interface Statement {
    bind (...values: Array<number | string>): Statement;
    all<T> (): Promise<{ results: T[] }>;
}

export interface AudienceDatabase {
    prepare (sql: string): Statement;
    batch (statements: Statement[]): Promise<unknown>;
}

const DAY_MS = 86_400_000;
const HEADERS = { 'Cache-Control': 'no-store' };

export async function audienceResponse (request: Request, db: AudienceDatabase | undefined, validExhibit: (id: string) => boolean): Promise<Response>
{
    const url = new URL(request.url);
    const isView = url.pathname === '/api/audience/view';
    if (!isView && url.pathname !== '/api/audience/stats') return new Response(null, { status: 404, headers: HEADERS });
    const method = isView ? 'POST' : 'GET';
    if (request.method !== method) return new Response(null, { status: 405, headers: { ...HEADERS, Allow: method } });
    if (!db) return new Response(null, { status: 503, headers: HEADERS });

    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const cutoff = new Date(now - 29 * DAY_MS).toISOString().slice(0, 10);
    try
    {
        if (!isView)
        {
            const { results } = await db.prepare(
                'SELECT exhibit_id AS exhibitId, sum(views) AS views FROM audience_daily WHERE day >= ? GROUP BY exhibit_id'
            ).bind(cutoff).all<{ exhibitId: string; views: number }>();
            return Response.json({ from: cutoff, through: day, views: results }, { headers: HEADERS });
        }

        if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403, headers: HEADERS });
        if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json')
            return new Response(null, { status: 415, headers: HEADERS });
        if (Number(request.headers.get('Content-Length') ?? 0) > 256)
            return new Response(null, { status: 413, headers: HEADERS });

        let input: unknown;
        try
        {
            const text = await request.text();
            if (text.length > 256) return new Response(null, { status: 413, headers: HEADERS });
            input = JSON.parse(text);
        }
        catch { return new Response(null, { status: 400, headers: HEADERS }); }
        if (typeof input !== 'object' || input === null || !('exhibitId' in input)
            || Object.keys(input).length !== 1 || typeof input.exhibitId !== 'string' || !validExhibit(input.exhibitId))
            return new Response(null, { status: 400, headers: HEADERS });

        await db.batch([
            db.prepare('DELETE FROM audience_daily WHERE day < ?').bind(cutoff),
            db.prepare('INSERT INTO audience_daily (day, exhibit_id, views) VALUES (?, ?, 1) '
                + 'ON CONFLICT(day, exhibit_id) DO UPDATE SET views = views + 1').bind(day, input.exhibitId)
        ]);
        return new Response(null, { status: 204, headers: HEADERS });
    }
    catch { return new Response(null, { status: 503, headers: HEADERS }); }
}
