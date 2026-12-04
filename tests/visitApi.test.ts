import { expect, it, vi } from 'vitest';

const seed = 'banc-des-graines';
const second = 'classe-en-orbite';

async function setup (mock: boolean)
{
    vi.resetModules();
    vi.stubEnv('VITE_USE_MOCK_API', String(mock));
    const api = await import('../apps/web/src/api/visitApi');
    const { store } = await import('../apps/web/src/state/store');
    return { ...api, store };
}

it('awards one token for concurrent and repeated restoration', async () => {
    const { restoreExhibit, store } = await setup(true);
    const results = await Promise.all([restoreExhibit(seed), restoreExhibit(seed)]);
    expect(results.map((r) => r.newlyAwarded)).toEqual([true, false]);
    expect(await restoreExhibit(seed)).toMatchObject({ balance: 1, newlyAwarded: false });
    expect(store.get().restored).toEqual([seed]);
    await expect(restoreExhibit('missing')).rejects.toMatchObject({ code: 'UNKNOWN_EXHIBIT' });
});

it('hydrates once and applies concurrent HTTP restorations in order', async () => {
    const fetch = vi.fn()
        .mockResolvedValueOnce(Response.json({ balance: 2, restored: ['former-exhibit'], cards: [] }))
        .mockResolvedValueOnce(Response.json({ balance: 3, restored: ['former-exhibit', seed], newlyAwarded: true }))
        .mockResolvedValueOnce(Response.json({ balance: 4, restored: ['former-exhibit', seed, second], newlyAwarded: true }));
    vi.stubGlobal('fetch', fetch);
    const { fetchVisit, restoreExhibit, store } = await setup(false);
    await Promise.all([fetchVisit(), restoreExhibit(seed), restoreExhibit(second), restoreExhibit(seed)]);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/visit', '/api/visit/restorations/' + seed, '/api/visit/restorations/' + second]);
    expect(store.get()).toMatchObject({ restored: ['former-exhibit', seed, second], balance: 4 });
});

it('keeps a failed remote write retryable without granting local credit', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const { restoreExhibit, store } = await setup(false);
    await expect(restoreExhibit(seed)).rejects.toMatchObject({ code: 'NETWORK' });
    expect(store.get()).toMatchObject({ balance: 0, restored: [] });
});

it('restores the standalone visit after reload and leaves the server authoritative', async () => {
    const disk = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => disk.get(key) ?? null, setItem: (key: string, value: string) => disk.set(key, value) });
    const before = await setup(true);
    await before.restoreExhibit(seed);
    const reloaded = await setup(true);
    await reloaded.fetchVisit();
    expect(reloaded.store.get()).toMatchObject({ restored: [seed], balance: 1 });
    expect(await reloaded.restoreExhibit(seed)).toMatchObject({ balance: 1, newlyAwarded: false });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ balance: 4, restored: [second], cards: [] })));
    const online = await setup(false);
    await online.fetchVisit();
    expect(online.store.get()).toMatchObject({ restored: [second], balance: 4 });
    expect(JSON.parse(disk.get('musea:visit:v1')!)).toMatchObject({ restored: [seed], balance: 1 });
});

it('starts a usable visit when the stored state is invalid or storage is blocked', async () => {
    vi.stubGlobal('localStorage', {
        getItem: () => '{"balance":-1,"restored":[],"cards":[]}',
        setItem: () => { throw new Error('Storage disabled'); }
    });
    const { fetchVisit, restoreExhibit, store } = await setup(true);
    await fetchVisit();
    expect(store.get().balance).toBe(0);
    expect(await restoreExhibit(seed)).toMatchObject({ balance: 1, newlyAwarded: true });
    expect(await restoreExhibit(second)).toMatchObject({ balance: 2, newlyAwarded: true });
});
