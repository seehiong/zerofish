export interface GameAudioOptions {
    /** Each sound's file, or several takes of it to pick from at random. URLs resolve against the page. */
    sounds: Record<string, string | readonly string[]>;
    /** Volume of everything, from 0 to 1. */
    volume?: number;
    muted?: boolean;
}
export interface PlayOptions {
    volume?: number;
    /** Playback speed, which also changes the pitch. */
    rate?: number;
}
export interface LoopOptions {
    volume?: number;
    /** Seconds to fade in, and to fade out whatever the channel was playing. */
    fade?: number;
}
/**
 * Sound effects and looping channels, such as music and ambience.
 * Sound starts at the first tap or key press, as browsers require, and pauses while the page is hidden.
 */
export declare class GameAudio {
    private readonly urls;
    private readonly buffers;
    private readonly ready;
    private readonly failed;
    private readonly loops;
    private context;
    private master;
    private level;
    private isMuted;
    private isPaused;
    private disposed;
    private resumedAt;
    private lastGesture;
    constructor(options: GameAudioOptions);
    get muted(): boolean;
    set muted(muted: boolean);
    /** Silences everything, and carries on from the same place afterwards. */
    get paused(): boolean;
    set paused(paused: boolean);
    get volume(): number;
    set volume(volume: number);
    /** Where to connect sounds the app synthesizes itself. Null while nothing can be heard. */
    get output(): AudioNode | null;
    /** Download sounds before they are needed, all of them by default. Returns the names that failed. */
    preload(names?: Iterable<string>): Promise<string[]>;
    /** Play a sound once. Returns false if it cannot be heard now or has not finished loading. */
    play(name: string, { volume, rate }?: PlayOptions): boolean;
    /**
     * Keep a sound looping on a channel, replacing what the channel was playing. It can be called at any time:
     * the loop starts once the sound has loaded and the browser allows it.
     */
    playLoop(channel: string, name: string, { volume, fade }?: LoopOptions): void;
    stopLoop(channel: string, fade?: number): void;
    dispose(): void;
    private load;
    private silenced;
    private audible;
    private readonly applySilence;
    private resume;
    private readonly handleGesture;
    private openContext;
    private closeContext;
    private startLoop;
    private connect;
    private ramp;
}
