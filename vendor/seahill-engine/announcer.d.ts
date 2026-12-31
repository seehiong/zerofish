export interface Announcement {
    title: string;
    detail?: string;
    /** How long it stays up. */
    seconds?: number;
}
/**
 * A large, brief message for something the player must not miss, such as a new wave or a reshuffled board.
 * One shows at a time, and a new one replaces it. Taps pass through it. Style it with announcer.css.
 */
export declare class Announcer {
    private readonly region;
    private timer;
    constructor(host?: HTMLElement);
    show({ title, detail, seconds }: Announcement): void;
    clear(): void;
    dispose(): void;
}
