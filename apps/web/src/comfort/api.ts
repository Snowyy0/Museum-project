import { catalogue } from '@musea/shared/content';
import { localAdaptation, checkGrounding, type AdaptMode } from '@musea/shared/adapt';

/*
 * Plaque rewrites for comfort profiles. The browser sends POST /api/adapt { exhibitId, mode }
 * (an existing ID and a mode, nothing about the visitor). The server asks the model and checks
 * the answer against the plaque; the browser checks it again. If the endpoint is missing, slow or
 * returns something off the plaque, the local version is used and labelled as such.
 */

export interface Adaptation { lines: string[]; source: 'model' | 'local' }

const cache = new Map<string, Promise<Adaptation>>();

function local (exhibitId: string, mode: AdaptMode): Adaptation
{
    const exhibit = catalogue.byId.get(exhibitId);
    return { lines: exhibit ? localAdaptation(exhibit, mode) : [], source: 'local' };
}

async function ask (exhibitId: string, mode: AdaptMode): Promise<Adaptation>
{
    const exhibit = catalogue.byId.get(exhibitId);
    if (!exhibit) return local(exhibitId, mode);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try
    {
        const res = await fetch('/api/adapt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ exhibitId, mode }),
            credentials: 'same-origin',
            signal: controller.signal
        });
        if (!res.ok) throw new Error(String(res.status));
        const body: unknown = await res.json();
        const lines = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).lines : undefined;
        if ((body as Record<string, unknown>).source !== 'model' || !checkGrounding(lines, exhibit, mode).ok) throw new Error('invalid');
        return { lines: lines as string[], source: 'model' };
    }
    catch { return local(exhibitId, mode); }
    finally { clearTimeout(timer); }
}

/** One request per plaque and mode for the visit; a local answer is retried on the next visit. */
export function adaptPlaque (exhibitId: string, mode: AdaptMode): Promise<Adaptation>
{
    const key = `${exhibitId}:${mode}`;
    const pending = cache.get(key);
    if (pending) return pending;
    const request = ask(exhibitId, mode).then((a) => { if (a.source === 'local') cache.delete(key); return a; });
    cache.set(key, request);
    return request;
}
