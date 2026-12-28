/**
 * Namespaced localStorage wrapper with an in-memory fallback when storage is unavailable
 * or throws (e.g. private browsing restrictions or quota limits).
 */
export class LocalStore {
    namespace;
    memory = new Map();
    constructor(namespace = '') {
        this.namespace = namespace;
    }
    resolveKey(key) {
        return this.namespace ? `${this.namespace}:${key}` : key;
    }
    getStorage() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage;
            }
        }
        catch {
            // Ignore storage access errors
        }
        return null;
    }
    getRaw(key) {
        const fullKey = this.resolveKey(key);
        const storage = this.getStorage();
        if (storage) {
            try {
                return storage.getItem(fullKey);
            }
            catch {
                // Fall through to in-memory store
            }
        }
        return this.memory.get(fullKey) ?? null;
    }
    setRaw(key, value) {
        const fullKey = this.resolveKey(key);
        const storage = this.getStorage();
        if (storage) {
            try {
                storage.setItem(fullKey, value);
                this.memory.set(fullKey, value);
                return true;
            }
            catch {
                // Fall through to in-memory store
            }
        }
        this.memory.set(fullKey, value);
        return false;
    }
    get(key, fallback) {
        const raw = this.getRaw(key);
        if (raw === null)
            return fallback;
        try {
            return JSON.parse(raw);
        }
        catch {
            return fallback;
        }
    }
    set(key, value) {
        try {
            return this.setRaw(key, JSON.stringify(value));
        }
        catch {
            return false;
        }
    }
    update(key, fallback, updater) {
        const next = updater(this.get(key, fallback));
        this.set(key, next);
        return next;
    }
    remove(key) {
        const fullKey = this.resolveKey(key);
        this.memory.delete(fullKey);
        const storage = this.getStorage();
        if (storage) {
            try {
                storage.removeItem(fullKey);
            }
            catch {
                // Ignore removal errors
            }
        }
    }
    has(key) {
        return this.getRaw(key) !== null;
    }
}
