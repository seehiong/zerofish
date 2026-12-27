/**
 * ZeroFish audio engine powered by rendered `seahill_sfx/zerofish` OGG assets
 * (BGM loops, deep reef ambience, and multi-take SFX), with procedural Web Audio
 * synthesis as a seamless fallback while buffers load or on codecs without OGG.
 */
export type BgmTrack = 'menu' | 'reef' | 'boss';

const SFX_TAKES: Record<string, number> = {
  select: 2,
  match: 2,
  sonar_blast: 1,
  mismatch: 2,
  shield_block: 2,
  life_lost: 1,
  reshuffle: 1,
  victory: 1,
  game_over: 1,
  koi_bonus: 1,
  boss_intro: 1,
  boss_hit: 2,
  boss_scramble: 1,
  boss_defeat: 1,
};

const BGM_VOLUME = 0.28;
const AMBIENCE_VOLUME = 0.14;
const DANCE_VOLUME = 0.36;

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private suspended = false;
  private lastGesture: { ctx: AudioContext | null; time: number; at: number } | null = null;
  private preloadStarted = false;

  private readonly sfxBuffers = new Map<string, AudioBuffer[]>();
  private readonly bgmBuffers = new Map<string, AudioBuffer>();
  private ambienceBuffer: AudioBuffer | null = null;

  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private currentBgmKey: string | null = null;
  private desiredBgmKey: string | null = null;

  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;

  private danceTimerId: number | null = null;
  private danceActive = false;
  private danceTrack = 0;
  private danceStep = 0;

  private resolveAudioUrl(rel: string): string {
    const base = import.meta.env.BASE_URL || './';
    return `${base.endsWith('/') ? base : `${base}/`}audio/${rel}`;
  }

  /**
   * iPhones silence web audio in Silent Mode unless the page asks for a "playback" session, as music apps do.
   * That can stop other apps' music, so give it up while the game is muted.
   */
  private updateAudioSession(): void {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = this.muted ? 'auto' : 'playback';
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateAudioSession();
    if (muted) {
      this.stopBgmNode();
      this.stopAmbienceNode();
      this.clearDanceInterval();
    } else {
      this.unlock();
      if (this.danceActive) {
        this.startDanceOutput();
      } else if (this.desiredBgmKey) {
        this.startBgmKey(this.desiredBgmKey, BGM_VOLUME);
        this.startAmbience();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Silences everything, and carries on from the same place afterwards. */
  public setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    this.lastGesture = null; // The clock stands still while suspended.
    if (!this.ctx || !this.unlocked) return;
    (suspended ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  /** Browsers allow sound only after a tap or key press, so call this on each one. It does nothing once sound is on. */
  public unlockOnGesture(): void {
    if (this.suspended) return;
    const replaced = this.replaceStuckContext();
    if (!replaced && this.unlocked && this.ctx?.state === 'running') return;
    this.unlock();
  }

  /** Phones can leave a context silent, even one that says it is running. Its clock then stands still between taps. */
  private replaceStuckContext(): boolean {
    const at = performance.now();
    const last = this.lastGesture;
    if (last && at - last.at < 1000) return false; // One tap sends several events, and resuming takes a moment.
    const stuck = !!last?.ctx && last.ctx === this.ctx && last.ctx.currentTime === last.time;
    if (stuck) {
      this.closeContext();
      this.ensureContext(true);
    }
    this.lastGesture = { ctx: this.ctx, time: this.ctx?.currentTime ?? 0, at };
    return stuck;
  }

  private closeContext(): void {
    this.stopBgmNode();
    this.stopAmbienceNode();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  public dispose(): void {
    this.danceActive = false;
    this.desiredBgmKey = null;
    this.clearDanceInterval();
    this.closeContext();
  }

  public unlock(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.unlocked = true;
    this.preloadAll(ctx);
    if (!this.muted) {
      if (this.danceActive) {
        this.startDanceOutput();
      } else if (this.desiredBgmKey && !this.bgmSource) {
        this.startBgmKey(this.desiredBgmKey, BGM_VOLUME);
        this.startAmbience();
      }
    }
  }

  private ensureContext(allowMuted = false): AudioContext | null {
    if (this.muted && !allowMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.updateAudioSession();
      this.ctx = new AudioCtx();
    }
    // Not only 'suspended': iPhones also report 'interrupted', after a call or another app.
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !this.suspended) {
      this.ctx.resume().catch(() => {});
    }
    if (!this.preloadStarted) {
      this.preloadAll(this.ctx);
    }
    return this.ctx;
  }

  private preloadAll(ctx: AudioContext): void {
    if (this.preloadStarted) return;
    this.preloadStarted = true;

    // Decode all BGM loops
    const bgmKeys = ['menu_0', 'reef_0', 'reef_1', 'boss_0', 'dance_0', 'dance_1', 'dance_2'];
    for (const key of bgmKeys) {
      this.fetchBuffer(ctx, `bgm/${key}.ogg`).then((buf) => {
        if (!buf) return;
        this.bgmBuffers.set(key, buf);
        if (!this.muted && this.unlocked) {
          if (this.danceActive && key === `dance_${this.danceTrack % 3}` && !this.bgmSource) {
            this.startBgmKey(key, DANCE_VOLUME);
          } else if (!this.danceActive && this.desiredBgmKey === key && this.currentBgmKey !== key) {
            this.startBgmKey(key, BGM_VOLUME);
          }
        }
      });
    }

    // Decode underwater ambience loop
    this.fetchBuffer(ctx, 'ambience/underwater_0.ogg').then((buf) => {
      if (!buf) return;
      this.ambienceBuffer = buf;
      if (!this.muted && this.unlocked && this.desiredBgmKey && !this.danceActive && !this.ambienceSource) {
        this.startAmbience();
      }
    });

    // Decode all SFX takes
    for (const [name, count] of Object.entries(SFX_TAKES)) {
      const arr: AudioBuffer[] = [];
      this.sfxBuffers.set(name, arr);
      for (let i = 0; i < count; i++) {
        this.fetchBuffer(ctx, `sfx/${name}_${i}.ogg`).then((buf) => {
          if (buf) arr.push(buf);
        });
      }
    }
  }

  private async fetchBuffer(ctx: AudioContext, rel: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(this.resolveAudioUrl(rel));
      if (!res.ok) return null;
      const data = await res.arrayBuffer();
      return await (this.ctx ?? ctx).decodeAudioData(data); // The first context may have been replaced.
    } catch {
      return null;
    }
  }

  private playBufferSfx(name: string, volume = 0.72, playbackRate = 1.0): boolean {
    if (this.muted) return true;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const pool = this.sfxBuffers.get(name);
    if (!pool || pool.length === 0) return false;
    const buf = pool[Math.floor(Math.random() * pool.length)];
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    gain.gain.value = volume;
    src.connect(gain).connect(ctx.destination);
    src.start(0);
    return true;
  }

  public playBgm(track: BgmTrack, variant = 0): void {
    const key =
      track === 'reef' ? `reef_${Math.abs(variant) % 2}` : track === 'boss' ? 'boss_0' : 'menu_0';
    this.desiredBgmKey = key;
    if (this.danceActive || this.muted) return;
    if (this.currentBgmKey === key && this.bgmSource) return;
    this.startBgmKey(key, BGM_VOLUME);
    this.startAmbience();
  }

  public stopBgm(): void {
    this.desiredBgmKey = null;
    this.stopBgmNode();
    this.stopAmbienceNode();
  }

  private startBgmKey(key: string, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = this.bgmBuffers.get(key);
    if (!buf) {
      this.currentBgmKey = null;
      return;
    }
    this.stopBgmNode();
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.45);
    src.connect(gain).connect(ctx.destination);
    src.start(0);
    this.bgmSource = src;
    this.bgmGain = gain;
    this.currentBgmKey = key;
  }

  private stopBgmNode(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // already stopped
      }
      this.bgmSource.disconnect();
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      this.bgmGain.disconnect();
      this.bgmGain = null;
    }
    this.currentBgmKey = null;
  }

  private startAmbience(): void {
    if (this.muted || this.ambienceSource || !this.ambienceBuffer) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = this.ambienceBuffer;
    src.loop = true;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(AMBIENCE_VOLUME, ctx.currentTime + 0.8);
    src.connect(gain).connect(ctx.destination);
    src.start(0);
    this.ambienceSource = src;
    this.ambienceGain = gain;
  }

  private stopAmbienceNode(): void {
    if (this.ambienceSource) {
      try {
        this.ambienceSource.stop();
      } catch {
        // already stopped
      }
      this.ambienceSource.disconnect();
      this.ambienceSource = null;
    }
    if (this.ambienceGain) {
      this.ambienceGain.disconnect();
      this.ambienceGain = null;
    }
  }

  // --- SFX (rendered OGG primary, procedural oscillator fallback) ---

  public playSelect(): void {
    if (this.playBufferSfx('select', 0.55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playMatch(combo: number): void {
    const pitchMult = Math.min(1 + combo * 0.05, 1.45);
    if (this.playBufferSfx('match', 0.68, pitchMult)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.045;
      osc.type = idx === 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * pitchMult, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  public playSonarBlast(): void {
    if (this.playBufferSfx('sonar_blast', 0.78)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1180, now);
    ping.frequency.exponentialRampToValueAtTime(290, now + 0.52);
    pingGain.gain.setValueAtTime(0.001, now);
    pingGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    ping.connect(pingGain).connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.58);
  }

  public playMismatch(): void {
    if (this.playBufferSfx('mismatch', 0.62)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.connect(ctx.destination);
    [
      { start: 0, fStart: 250, fEnd: 205, dur: 0.11 },
      { start: 0.125, fStart: 190, fEnd: 132, dur: 0.17 },
    ].forEach((p) => {
      const t = now + p.start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(p.fStart, t);
      osc.frequency.exponentialRampToValueAtTime(p.fEnd, t + p.dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
      osc.connect(gain).connect(filter);
      osc.start(t);
      osc.stop(t + p.dur + 0.015);
    });
  }

  public playShieldBlock(): void {
    if (this.playBufferSfx('shield_block', 0.68)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.2);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playLifeLost(): void {
    if (this.playBufferSfx('life_lost', 0.72)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [160, 118].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.1;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, start + 0.22);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  public playReshuffle(): void {
    if (this.playBufferSfx('reshuffle', 0.58)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 392, 493.88, 587.33, 659.25].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playVictory(): void {
    if (this.playBufferSfx('victory', 0.76)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.08;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playGameOver(): void {
    if (this.playBufferSfx('game_over', 0.70)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 349.23, 311.13, 261.63].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.14;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playKoiBonus(): void {
    if (this.playBufferSfx('koi_bonus', 0.72)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 880, 1174.66, 1567.98].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.04;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playBossIntro(): void {
    if (this.playBufferSfx('boss_intro', 0.78)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [98, 130.81].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, now + 0.72);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.09, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.82);
    });
  }

  public playBossHit(): void {
    if (this.playBufferSfx('boss_hit', 0.72)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playBossScramble(): void {
    if (this.playBufferSfx('boss_scramble', 0.68)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playBossDefeat(): void {
    if (this.playBufferSfx('boss_defeat', 0.80)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.065;
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }

  public startDanceMusic(trackIndex = 0): void {
    this.danceActive = true;
    this.danceTrack = trackIndex % 3;
    this.danceStep = 0;
    this.stopAmbienceNode();
    this.clearDanceInterval();
    if (!this.muted) {
      this.startDanceOutput();
    }
  }

  private startDanceOutput(): void {
    const key = `dance_${this.danceTrack % 3}`;
    if (this.bgmBuffers.has(key)) {
      this.clearDanceInterval();
      this.startBgmKey(key, DANCE_VOLUME);
    } else {
      this.stopBgmNode();
      this.scheduleDanceLoop();
    }
  }

  public stopDanceMusic(): void {
    this.danceActive = false;
    this.clearDanceInterval();
    this.stopBgmNode();
    if (!this.muted && this.desiredBgmKey) {
      this.startBgmKey(this.desiredBgmKey, BGM_VOLUME);
      this.startAmbience();
    }
  }

  private clearDanceInterval(): void {
    if (this.danceTimerId !== null) {
      window.clearInterval(this.danceTimerId);
      this.danceTimerId = null;
    }
  }

  private scheduleDanceLoop(): void {
    this.clearDanceInterval();
    const tracks: { bpm: number; melody: number[]; bass: number[] }[] = [
      {
        bpm: 132,
        melody: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 0],
        bass: [130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0, 130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0],
      },
      {
        bpm: 138,
        melody: [587.33, 739.99, 880, 1174.66, 987.77, 880, 739.99, 659.25, 587.33, 0, 739.99, 880, 987.77, 880, 739.99, 0],
        bass: [146.83, 0, 220.0, 0, 196.0, 0, 220.0, 0, 146.83, 0, 185.0, 0, 196.0, 0, 220.0, 0],
      },
      {
        bpm: 126,
        melody: [659.25, 783.99, 987.77, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33, 659.25, 783.99, 987.77, 783.99, 659.25, 523.25, 0],
        bass: [164.81, 0, 196.0, 0, 130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0],
      },
    ];
    const t = tracks[this.danceTrack % tracks.length];
    const stepMs = Math.round((60 / t.bpm / 2) * 1000);
    const playStep = () => {
      if (!this.danceActive || this.muted || this.suspended) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const idx = this.danceStep % t.melody.length;
      const leadFreq = t.melody[idx];
      const bassFreq = t.bass[idx];
      if (leadFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(leadFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }
      if (bassFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.08, now + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        bOsc.connect(bGain).connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.28);
      }
      this.danceStep += 1;
    };
    playStep();
    this.danceTimerId = window.setInterval(playStep, stepMs);
  }
}
