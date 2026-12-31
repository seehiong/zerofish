// Touch browsers unlock sound on release and mouse browsers on press.
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
/**
 * Sound effects and looping channels, such as music and ambience.
 * Sound starts at the first tap or key press, as browsers require, and pauses while the page is hidden.
 */
export class GameAudio {
    urls = new Map();
    buffers = new Map();
    ready = new Map();
    failed = new Set();
    loops = new Map();
    context = null;
    master = null;
    level;
    isMuted;
    isPaused = false;
    disposed = false;
    resumedAt = -Infinity;
    lastGesture = null;
    constructor(options) {
        for (const [name, files] of Object.entries(options.sounds)) {
            this.urls.set(name, typeof files === 'string' ? [files] : files);
        }
        this.level = clampVolume(options.volume ?? 1);
        this.isMuted = options.muted ?? false;
        GESTURES.forEach((type) => window.addEventListener(type, this.handleGesture, true));
        document.addEventListener('visibilitychange', this.applySilence);
    }
    get muted() { return this.isMuted; }
    set muted(muted) {
        this.isMuted = muted;
        this.applySilence();
    }
    /** Silences everything, and carries on from the same place afterwards. */
    get paused() { return this.isPaused; }
    set paused(paused) {
        this.isPaused = paused;
        this.applySilence();
    }
    get volume() { return this.level; }
    set volume(volume) {
        this.level = clampVolume(volume);
        if (this.context)
            this.master?.gain.setTargetAtTime(this.level, this.context.currentTime, 0.02);
    }
    /** Where to connect sounds the app synthesizes itself. Null while nothing can be heard. */
    get output() {
        return this.audible() ? this.master : null;
    }
    /** Download sounds before they are needed, all of them by default. Returns the names that failed. */
    async preload(names = this.urls.keys()) {
        const all = [...names];
        const loaded = await Promise.all(all.map((name) => this.load(name)));
        return all.filter((_, index) => !loaded[index].length);
    }
    /** Play a sound once. Returns false if it cannot be heard now or has not finished loading. */
    play(name, { volume = 1, rate = 1 } = {}) {
        const takes = this.ready.get(name);
        // A missing file must not be requested again on every shot or footstep.
        if (!takes && !this.failed.has(name))
            void this.load(name);
        if (!takes?.length || !this.audible())
            return false;
        const { source, gain } = this.connect(takes, volume);
        source.playbackRate.value = rate;
        source.onended = () => gain.disconnect();
        source.start();
        return true;
    }
    /**
     * Keep a sound looping on a channel, replacing what the channel was playing. It can be called at any time:
     * the loop starts once the sound has loaded and the browser allows it.
     */
    playLoop(channel, name, { volume = 1, fade = 0.5 } = {}) {
        if (this.disposed)
            return;
        const current = this.loops.get(channel);
        const loop = current?.name === name ? Object.assign(current, { volume, fade }) : { name, volume, fade };
        if (loop.gain) {
            this.ramp(loop.gain, volume, fade);
            return;
        }
        if (loop !== current)
            this.stopLoop(channel, fade);
        this.loops.set(channel, loop);
        void this.load(name).then(() => this.startLoop(channel, loop));
    }
    stopLoop(channel, fade = 0.5) {
        const loop = this.loops.get(channel);
        this.loops.delete(channel);
        const { source, gain } = loop ?? {};
        if (!source || !gain || !this.context)
            return;
        this.ramp(gain, 0, fade);
        source.onended = () => gain.disconnect();
        source.stop(this.context.currentTime + fade);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        GESTURES.forEach((type) => window.removeEventListener(type, this.handleGesture, true));
        document.removeEventListener('visibilitychange', this.applySilence);
        this.loops.clear();
        this.closeContext();
        this.ready.clear();
        this.buffers.clear();
        setAudioSession('auto');
    }
    load(name) {
        let loading = this.buffers.get(name);
        if (!loading) {
            const files = this.urls.get(name);
            if (!files)
                throw new Error(`Unknown sound: ${name}`);
            this.failed.delete(name);
            loading = Promise.all(files.map(fetchSound)).then((takes) => {
                const loaded = takes.filter((take) => take !== null);
                if (this.disposed)
                    return [];
                if (loaded.length) {
                    this.ready.set(name, loaded);
                }
                else {
                    // preload() and playLoop() try again.
                    this.buffers.delete(name);
                    this.failed.add(name);
                }
                return loaded;
            });
            this.buffers.set(name, loading);
        }
        return loading;
    }
    silenced() {
        return this.isMuted || this.isPaused || document.hidden;
    }
    audible() {
        if (!this.context || this.silenced())
            return false;
        // A context that is still resuming plays what it is given. One the phone has interrupted would save it all up.
        return this.context.state === 'running' || performance.now() - this.resumedAt < 1000;
    }
    applySilence = () => {
        if (this.disposed)
            return;
        this.lastGesture = null; // The clock stands still while suspended.
        // Unmuting is often the tap that first allows sound.
        if (!this.silenced())
            this.handleGesture();
        if (!this.context)
            return;
        // iPhones mute web audio in Silent Mode unless the page asks for a "playback" session, as music apps do.
        // That can stop another app's music, so give it up while muted.
        setAudioSession(this.isMuted ? 'auto' : 'playback');
        if (this.silenced())
            this.context.suspend().catch(() => { });
        else
            this.resume(this.context);
    };
    resume(context) {
        this.resumedAt = performance.now();
        context.resume().catch(() => { });
    }
    handleGesture = () => {
        if (this.silenced() || navigator.userActivation?.isActive === false)
            return;
        const at = performance.now();
        const last = this.lastGesture;
        // One tap sends several events, and resuming takes a moment.
        if (last && last.context.state === 'running' && at - last.at < 1000)
            return;
        // Phones can leave a context silent, even one that says it is running. Its clock then stands still between taps.
        if (last && at - last.at >= 1000 && last.context.currentTime === last.time)
            this.closeContext();
        if (!this.context)
            this.openContext();
        const context = this.context;
        if (!context)
            return;
        // Not only 'suspended': iPhones also report 'interrupted', after a call or another app.
        if (context.state !== 'running')
            this.resume(context);
        if (!last || last.context !== context || at - last.at >= 1000) {
            this.lastGesture = { context, time: context.currentTime, at };
        }
    };
    openContext() {
        if (typeof AudioContext === 'undefined')
            return;
        setAudioSession('playback');
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.level;
        this.master.connect(this.context.destination);
        this.loops.forEach((loop, channel) => this.startLoop(channel, loop));
    }
    closeContext() {
        this.context?.close().catch(() => { });
        this.context = null;
        this.master = null;
        this.lastGesture = null;
        this.loops.forEach((loop) => { loop.source = loop.gain = undefined; });
    }
    startLoop(channel, loop) {
        const takes = this.ready.get(loop.name);
        if (!this.context || !takes || loop.source || this.loops.get(channel) !== loop)
            return;
        Object.assign(loop, this.connect(takes, 0));
        loop.source.loop = true;
        this.ramp(loop.gain, loop.volume, loop.fade);
        loop.source.start();
    }
    connect(takes, volume) {
        const source = this.context.createBufferSource();
        source.buffer = takes[Math.floor(Math.random() * takes.length)];
        const gain = this.context.createGain();
        gain.gain.value = volume;
        source.connect(gain).connect(this.master);
        return { source, gain };
    }
    ramp(gain, volume, seconds) {
        const now = this.context.currentTime;
        const from = gain.gain.value;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(from, now);
        gain.gain.linearRampToValueAtTime(volume, now + seconds);
    }
}
function clampVolume(volume) {
    return Math.min(1, Math.max(0, volume));
}
function setAudioSession(type) {
    const session = navigator.audioSession;
    if (session)
        session.type = type;
}
/** Decodes without an AudioContext, which browsers do not allow before the first tap. */
async function fetchSound(url) {
    try {
        const response = await fetch(url);
        if (!response.ok)
            return null;
        return await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
    }
    catch {
        return null;
    }
}
