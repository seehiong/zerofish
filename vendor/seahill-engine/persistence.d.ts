/**
 * Namespaced localStorage wrapper with an in-memory fallback when storage is unavailable
 * or throws (e.g. private browsing restrictions or quota limits).
 */
export declare class LocalStore {
    private readonly namespace;
    private readonly memory;
    constructor(namespace?: string);
    private resolveKey;
    private getStorage;
    getRaw(key: string): string | null;
    setRaw(key: string, value: string): boolean;
    get<T>(key: string, fallback: T): T;
    set<T>(key: string, value: T): boolean;
    update<T>(key: string, fallback: T, updater: (current: T) => T): T;
    remove(key: string): void;
    has(key: string): boolean;
}
