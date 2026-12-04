import { describe, expect, it, vi } from 'vitest';
import { audienceResponse } from '../server/musea-audience';

function createDb ()
{
    const bind = vi.fn();
    const all = vi.fn().mockResolvedValue({ results: [{ exhibitId: 'banc-des-graines', views: 2 }] });
    bind.mockReturnValue({ bind, all });
    const prepare = vi.fn().mockReturnValue({ bind, all });
    const batch = vi.fn().mockResolvedValue([]);
    return { prepare, batch, bind };
}

const origin = 'https://museum.example';
const id = 'banc-des-graines';
const known = (value: string): boolean => value === id;
const post = (body: unknown, from = origin): Request =>
    new Request(origin + '/api/audience/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: from },
        body: JSON.stringify(body)
    });

describe('first-party plaque counter', () => {
    it('validates destination, origin, payload and catalogue before touching the database', async () => {
        const db = createDb();
        expect((await audienceResponse(post({ exhibitId: id }), undefined, known)).status).toBe(503);
        expect((await audienceResponse(post({ exhibitId: id }, 'https://other.example'), db, known)).status).toBe(403);
        expect((await audienceResponse(post({ exhibitId: id, extra: 'do not collect' }), db, known)).status).toBe(400);
        expect((await audienceResponse(post({ exhibitId: 'unknown' }), db, known)).status).toBe(400);
        expect(db.prepare).not.toHaveBeenCalled();
    });

    it('increments a daily counter and serves only aggregate statistics', async () => {
        const db = createDb();
        const response = await audienceResponse(post({ exhibitId: id }), db, known);
        expect(response.status).toBe(204);
        expect(response.headers.get('set-cookie')).toBeNull();
        expect(db.batch).toHaveBeenCalledTimes(1);
        expect(db.bind).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), id);

        const stats = await audienceResponse(new Request(origin + '/api/audience/stats'), db, known);
        expect(stats.status).toBe(200);
        expect(stats.headers.get('cache-control')).toBe('no-store');
        expect(await stats.json()).toMatchObject({ views: [{ exhibitId: id, views: 2 }] });
        expect(db.batch).toHaveBeenCalledTimes(1);
    });
});
