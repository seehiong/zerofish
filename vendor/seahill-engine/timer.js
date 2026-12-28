/**
 * Engine-managed countdown/elapsed timer with start, pause, resume, reset,
 * time-up trigger callbacks, and optional LocalStore persistence.
 */
export class GameTimer {
    duration;
    elapsed = 0;
    running = false;
    paused = false;
    finished = false;
    repeat;
    onTick;
    listeners = new Set();
    persistence;
    saveAccum = 0;
    constructor(options) {
        this.duration = Math.max(0.001, options.durationSeconds);
        this.repeat = options.repeat ?? false;
        this.onTick = options.onTick;
        this.persistence = options.persistence;
        if (this.persistence) {
            const saved = this.persistence.store.get(this.persistence.key, null);
            if (saved &&
                typeof saved.elapsedSeconds === 'number' &&
                saved.elapsedSeconds >= 0 &&
                saved.elapsedSeconds < this.duration) {
                this.elapsed = saved.elapsedSeconds;
            }
            else {
                this.elapsed = 0;
            }
        }
        if (options.onTimeUp) {
            this.listeners.add(options.onTimeUp);
        }
        if (options.autoStart) {
            this.start();
        }
    }
    get elapsedSeconds() {
        return this.elapsed;
    }
    get remainingSeconds() {
        return Math.max(0, this.duration - this.elapsed);
    }
    get durationSeconds() {
        return this.duration;
    }
    get isRunning() {
        return this.running;
    }
    get isPaused() {
        return this.paused;
    }
    get isFinished() {
        return this.finished;
    }
    start() {
        if (this.finished) {
            this.elapsed = 0;
            this.finished = false;
        }
        this.running = true;
        this.paused = false;
    }
    pause() {
        if (!this.running)
            return;
        this.running = false;
        this.paused = true;
        this.flushPersistence();
    }
    resume() {
        if (!this.paused || this.finished)
            return;
        this.running = true;
        this.paused = false;
    }
    reset(newDurationSeconds) {
        if (typeof newDurationSeconds === 'number') {
            this.duration = Math.max(0.001, newDurationSeconds);
        }
        this.elapsed = 0;
        this.finished = false;
        this.saveAccum = 0;
        this.flushPersistence();
    }
    subscribeTimeUp(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
    tick(dt) {
        if (!this.running || this.finished || dt <= 0)
            return;
        this.elapsed += dt;
        this.onTick?.(this.elapsed, this.remainingSeconds);
        if (this.persistence) {
            const interval = this.persistence.saveIntervalSeconds ?? 5;
            this.saveAccum += dt;
            if (this.saveAccum >= interval) {
                this.saveAccum = 0;
                this.flushPersistence();
            }
        }
        if (this.elapsed >= this.duration) {
            if (this.repeat) {
                this.elapsed = this.elapsed % this.duration;
                this.saveAccum = 0;
                this.flushPersistence();
                this.notifyTimeUp();
            }
            else {
                this.elapsed = this.duration;
                this.running = false;
                this.paused = false;
                this.finished = true;
                this.saveAccum = 0;
                this.flushPersistence(0);
                this.notifyTimeUp();
            }
        }
    }
    dispose() {
        this.flushPersistence(this.finished ? 0 : this.elapsed);
        this.running = false;
        this.paused = false;
        this.listeners.clear();
    }
    flushPersistence(overrideElapsed) {
        if (!this.persistence)
            return;
        const value = overrideElapsed ?? (this.finished ? 0 : this.elapsed);
        this.persistence.store.set(this.persistence.key, {
            elapsedSeconds: Math.max(0, Number(value.toFixed(2))),
        });
    }
    notifyTimeUp() {
        Array.from(this.listeners).forEach((listener) => listener());
    }
}
