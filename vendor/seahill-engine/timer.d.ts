import type { LocalStore } from './persistence.js';
export interface GameTimerPersistence {
    store: LocalStore;
    key: string;
    saveIntervalSeconds?: number;
}
export interface GameTimerOptions {
    durationSeconds: number;
    autoStart?: boolean;
    repeat?: boolean;
    onTimeUp?: () => void;
    onTick?: (elapsedSeconds: number, remainingSeconds: number) => void;
    persistence?: GameTimerPersistence;
}
/**
 * Engine-managed countdown/elapsed timer with start, pause, resume, reset,
 * time-up trigger callbacks, and optional LocalStore persistence.
 */
export declare class GameTimer {
    private duration;
    private elapsed;
    private running;
    private paused;
    private finished;
    private readonly repeat;
    private readonly onTick?;
    private readonly listeners;
    private readonly persistence?;
    private saveAccum;
    constructor(options: GameTimerOptions);
    get elapsedSeconds(): number;
    get remainingSeconds(): number;
    get durationSeconds(): number;
    get isRunning(): boolean;
    get isPaused(): boolean;
    get isFinished(): boolean;
    start(): void;
    pause(): void;
    resume(): void;
    reset(newDurationSeconds?: number): void;
    subscribeTimeUp(listener: () => void): () => void;
    tick(dt: number): void;
    dispose(): void;
    private flushPersistence;
    private notifyTimeUp;
}
