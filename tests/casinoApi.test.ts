import { expect, it, vi } from 'vitest';

const seed = 'banc-des-graines';
const second = 'classe-en-orbite';

async function setup (mock: boolean)
{
    vi.resetModules();
    vi.stubEnv('VITE_USE_MOCK_API', String(mock));
    const visit = await import('../apps/web/src/api/visitApi');
    const api = await import('../apps/web/src/casino/api');
    const spin = await import('../apps/web/src/casino/spin');
    const { casino } = await import('../apps/web/src/casino/state');
    const { store } = await import('../apps/web/src/state/store');
    return { ...visit, ...api, ...spin, casino, store };
}

/** Make the crypto draw return these values in turn (the pocket is value % 37). */
function drawSequence (...values: number[]): void
{
    const queue = [...values];
    vi.spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
        (array as unknown as Uint32Array)[0] = queue.length > 1 ? queue.shift()! : queue[0];
        return array;
    });
}

it('takes the stakes only when the ball is launched, and replays a spin without another debit', async () => {
    const { restoreExhibit, spinRouletteOperation, store } = await setup(true);
    await restoreExhibit(seed);
    await restoreExhibit(second);
    drawSequence(17);
    const bets = [{ key: 'plein:17', stake: 1 }, { key: 'noir', stake: 1 }];
    const [result, replay] = await Promise.all([spinRouletteOperation('op1', bets, []), spinRouletteOperation('op1', bets, [])]);
    expect(replay).toEqual(result);
    expect(result.number).toBe(17);
    expect(result.settlement).toMatchObject({ staked: 2, returned: 36 + 2 });
    expect(store.get()).toMatchObject({ balance: 2 - 2 + 38, cards: [{ operationId: 'op1' }] });
});

it('refuses stakes above the balance and forged bets', async () => {
    const { restoreExhibit, spinRouletteOperation, store } = await setup(true);
    await restoreExhibit(seed);
    await expect(spinRouletteOperation('op-big', [{ key: 'rouge', stake: 2 }], [])).rejects.toMatchObject({ code: 'INSUFFICIENT_TOKENS' });
    await expect(spinRouletteOperation('op-forged', [{ key: 'plein:99', stake: 1 }], [])).rejects.toMatchObject({ code: 'NETWORK' });
    await expect(spinRouletteOperation('op-free', [{ key: 'rouge', stake: 0 }], [])).rejects.toMatchObject({ code: 'NETWORK' });
    expect(store.get()).toMatchObject({ balance: 1, cards: [] });
});

it('puts simple chances en prison on the zero and frees them on the next spin', async () => {
    const { restoreExhibit, spinRouletteOperation, store } = await setup(true);
    await restoreExhibit(seed);
    await restoreExhibit(second);
    drawSequence(0);
    const zero = await spinRouletteOperation('op-zero', [{ key: 'rouge', stake: 2 }], []);
    expect(zero.number).toBe(0);
    expect(zero.prison).toMatchObject([{ key: 'rouge', stake: 2, prison: true }]);
    expect(store.get().balance).toBe(0);
    drawSequence(3);
    const freed = await spinRouletteOperation('op-free', [], []);
    expect(freed.settlement.outcomes).toMatchObject([{ outcome: 'libere', amount: 2 }]);
    expect(store.get().balance).toBe(2);
});

it('keeps a completed card and its held stake together after refresh', async () => {
    const disk = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => disk.get(key) ?? null, setItem: (key: string, value: string) => disk.set(key, value) });
    const before = await setup(true);
    await before.restoreExhibit(seed);
    drawSequence(0);
    await before.spinRouletteOperation('op-zero', [{ key: 'rouge', stake: 1 }], []);

    const reloaded = await setup(true);
    await reloaded.fetchVisit();
    expect(reloaded.store.get()).toMatchObject({ balance: 0, cards: [{ operationId: 'op-zero' }] });
    expect(reloaded.casino.get()).toMatchObject({ prison: [{ key: 'rouge', stake: 1 }], history: [0] });
    drawSequence(3);
    const result = await reloaded.spinRouletteOperation('op-free', [], []);
    expect(result.settlement.outcomes[0]).toMatchObject({ outcome: 'libere', amount: 1 });
    expect(reloaded.store.get().balance).toBe(1);
    expect(reloaded.casino.get()).toMatchObject({ prison: [], history: [3, 0] });
});

it('plays one token on the Croupier’s suggestion when the layout is empty', async () => {
    const { restoreExhibit, spinRoulette, casino, store } = await setup(true);
    await spinRoulette();
    expect(casino.get().message).toMatch(/jeton Mémoire/);
    await restoreExhibit(seed);
    drawSequence(5);
    await spinRoulette();
    const s = casino.get();
    expect(s.result).toMatchObject({ number: 5 });
    expect(s.lastBets).toHaveLength(1);
    expect(s.lastBets[0]).toMatchObject({ kind: 'plein', stake: 1 });
    expect(s.history).toEqual([5]);
    expect(store.get().cards).toHaveLength(1);
});

it('sends the chip keys and the Croupier’s map to the server and trusts its number', async () => {
    const card = { operationId: 'http-op', exhibitId: seed, rarity: 'rare' };
    const fetch = vi.fn()
        .mockResolvedValueOnce(Response.json({ balance: 3, restored: [seed], cards: [] }))
        .mockResolvedValueOnce(Response.json({ ...card, number: 17, duplicate: false, jackpot: null, balance: 38, prison: [] }));
    vi.stubGlobal('fetch', fetch);
    const { spinRouletteOperation, store } = await setup(false);
    const pockets = ['', ...Array.from({ length: 36 }, () => seed)];
    const result = await spinRouletteOperation('http-op', [{ key: 'plein:17', stake: 1 }], pockets);
    const body = JSON.parse(fetch.mock.calls[1][1].body);
    expect(body).toEqual({ operationId: 'http-op', bets: [{ key: 'plein:17', stake: 1 }], pockets });
    expect(result).toMatchObject({ number: 17, settlement: { staked: 1, returned: 36 }, balance: 38 });
    expect(store.get()).toMatchObject({ balance: 38, cards: [card] });
});
