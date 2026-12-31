export type BusyUpdate = (message: string, fraction?: number) => void;
/** One blocking action at a time. Short operations finish without flashing a panel. */
export declare class BusyDialog {
    private readonly delayMs;
    private active;
    constructor(delayMs?: number);
    get busy(): boolean;
    run<T>(title: string, detail: string, task: (update: BusyUpdate) => Promise<T>): Promise<T | undefined>;
}
