/** Small choices kept in this browser, for SIGARRA pages only. Storage can be full or blocked, so nothing relies on it. */
export function recall<T>(key: string, isValid: (value: unknown) => value is T, fallback: T): T {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(`bettersig:${key}`) ?? "null");
        return isValid(value) ? value : fallback;
    } catch {
        return fallback;
    }
}

export function keep(key: string, value: unknown): void {
    try {
        localStorage.setItem(`bettersig:${key}`, JSON.stringify(value));
    } catch {
        // The choice still applies to this page, it just is not remembered.
    }
}
