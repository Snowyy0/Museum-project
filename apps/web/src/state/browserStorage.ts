/** Optional browser storage. Blocked storage leaves the current tab usable. */
export function readStorage (key: string): string | null | undefined
{
    try { return localStorage.getItem(key); }
    catch { return undefined; }
}

export function parseSaved (raw: string | null | undefined): Record<string, unknown> | null
{
    try
    {
        const value: unknown = raw ? JSON.parse(raw) : null;
        return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
    }
    catch { return null; }
}

export function saveStorage (key: string, value: object): string | undefined
{
    try
    {
        const raw = JSON.stringify(value);
        localStorage.setItem(key, raw);
        return raw;
    }
    catch { return undefined; }
}

export function savedCount (value: unknown): value is number
{
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
