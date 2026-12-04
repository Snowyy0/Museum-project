import { catalogue } from '@musea/shared/content';
import { ROOM_LABELS, wingForYear, type Exhibit } from '@musea/shared';

/*
 * AI curator. The browser sends allowlisted interest tags only (no personal data, no free text).
 * POST /api/curator is owned by R6/R2: the server picks unvisited candidates, asks the model,
 * and checks that the recommended ID exists. If the endpoint is missing, times out or answers
 * with an unknown ID, the local selector below takes over and the UI labels it.
 */

export interface Recommendation {
    exhibitId: string;
    reason: string;
    source: 'model' | 'local';
}

export const INTEREST_TAGS: readonly string[] = (() => {
    const counts = new Map<string, number>();
    for (const e of catalogue.exhibits) for (const t of e.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).slice(0, 12).map(([t]) => t);
})();

const norm = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

function isRecord (v: unknown): v is Record<string, unknown>
{
    return typeof v === 'object' && v !== null;
}

export function localRecommendation (tags: readonly string[], restored: readonly string[], exclude: readonly string[] = []): Recommendation | null
{
    const wanted = new Set(tags.map(norm));
    const done = new Set(restored);
    const scored = catalogue.exhibits
        .filter((e) => !exclude.includes(e.id))
        .map((e) => {
            const matches = e.tags.filter((t) => wanted.has(norm(t)));
            return { e, matches, score: matches.length * 3 + (done.has(e.id) ? 0 : 2) };
        })
        .sort((a, b) => b.score - a.score || a.e.year - b.e.year);
    const best = scored[0];
    if (!best) return null;
    return { exhibitId: best.e.id, reason: explain(best.e, best.matches, done.has(best.e.id)), source: 'local' };
}

function explain (e: Exhibit, matches: string[], alreadyRestored: boolean): string
{
    const wing = wingForYear(e.year);
    const why = matches.length > 0
        ? `Tu t’intéresses à « ${matches.join(' » et « ')} » : ce souvenir en parle`
        : 'Aucun souvenir ne correspond exactement, alors je te propose un détour';
    const where = `${ROOM_LABELS[e.room]}, aile ${wing?.id ?? ''}, ${e.year}`;
    const state = alreadyRestored ? ' Tu l’as déjà restauré : une seconde lecture ?' : ' Il attend encore d’être restauré.';
    return `${why}. « ${e.title} » (${where}).${state}`;
}

export async function recommend (tags: readonly string[], restored: readonly string[], exclude: readonly string[] = []): Promise<Recommendation | null>
{
    const desired = new Set(tags.map(norm));
    const allowed = INTEREST_TAGS.filter((tag) => desired.has(norm(tag))).slice(0, 5);
    const excluded = [...new Set(exclude.filter((id) => catalogue.byId.has(id)))];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try
    {
        const res = await fetch('/api/curator', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tags: allowed, exclude: excluded }),
            credentials: 'same-origin',
            signal: controller.signal
        });
        if (!res.ok) throw new Error(String(res.status));
        const body: unknown = await res.json();
        if (isRecord(body) && typeof body.exhibitId === 'string' && catalogue.byId.has(body.exhibitId)
            && !excluded.includes(body.exhibitId) && typeof body.reason === 'string' && body.source === 'model')
        {
            return { exhibitId: body.exhibitId, reason: body.reason, source: 'model' };
        }
        throw new Error('invalid curator response');
    }
    catch
    {
        return localRecommendation(allowed, restored, exclude);
    }
    finally
    {
        clearTimeout(timer);
    }
}
