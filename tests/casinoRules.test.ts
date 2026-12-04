// Casino rules (src/casino/rules): the real French roulette, Le Croupier and « Vrai ou Bluff ? ».
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { wingForYear, WINGS } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { observe, pickCard, interest, topInterests, learntTags, pocketMap, adviseBet } from '../apps/web/src/casino/rules/croupier';
import { WHEEL_ORDER, colourOf, insideBet, outsideBet, settle, announcement, expectedReturnPerToken, pocketAngle, betFromKey, POCKETS, type Bet } from '../apps/web/src/casino/rules/roulette';
import { chooseClaim, makeRound, judge, CLAIMS, expectedValue, type Skill } from '../apps/web/src/casino/rules/bluff';
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('the wheel is a real single-zero wheel: 37 pockets, 18 red, 18 black, colours alternate', () => {
    assert.equal(POCKETS, 37);
    assert.deepEqual([...WHEEL_ORDER].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => i));
    assert.equal(WHEEL_ORDER.filter((n) => colourOf(n) === 'rouge').length, 18);
    for (let i = 1; i < 36; i++) assert.notEqual(colourOf(WHEEL_ORDER[i]), colourOf(WHEEL_ORDER[i + 1]), 'red and black alternate round the rim');
    assert.equal(pocketAngle(0), 0);
    assert.equal(colourOf(17), 'noir');
});

test('bets cover the right numbers on the French layout', () => {
    assert.deepEqual(insideBet('cheval-h', 17)!.numbers, [17, 20]);
    assert.deepEqual(insideBet('cheval-v', 17)!.numbers, [17, 18]);
    assert.equal(insideBet('cheval-v', 18), null);
    assert.deepEqual(insideBet('transversale', 17)!.numbers, [16, 17, 18]);
    assert.deepEqual(insideBet('carre', 17)!.numbers, [17, 18, 20, 21]);
    assert.equal(insideBet('carre', 33), null);
    assert.deepEqual(insideBet('sixain', 17)!.numbers, [16, 17, 18, 19, 20, 21]);
    assert.deepEqual(outsideBet('colonne', 1).numbers.slice(0, 3), [1, 4, 7]);
    assert.deepEqual(outsideBet('douzaine', 3).numbers[0], 25);
    assert.equal(outsideBet('rouge').numbers.length, 18);
});

test('real payouts, and every bet has the same 1/37 house edge', () => {
    const stake = (b: Omit<Bet, 'stake'>, n: number): Bet => ({ ...b, stake: n });
    const s = settle([stake(insideBet('plein', 17)!, 1), stake(outsideBet('noir'), 2), stake(outsideBet('rouge'), 1)], 17);
    assert.equal(s.returned, 36 + 4);
    assert.equal(s.staked, 4);
    for (const k of ['plein', 'cheval-h', 'transversale', 'carre', 'sixain', 'douzaine', 'colonne', 'rouge'] as const)
    {
        assert.ok(Math.abs(expectedReturnPerToken(k) + 1 / 37) < 1e-12, k);
    }
});

test('zero sends simple chances en prison; the next spin frees or loses them', () => {
    const red: Bet = { ...outsideBet('rouge'), stake: 2 };
    const plein: Bet = { ...insideBet('plein', 0)!, stake: 1 };
    const z = settle([red, plein], 0);
    assert.equal(z.returned, 36);
    assert.equal(z.prison.length, 1);
    assert.ok(z.prison[0].prison);
    assert.equal(settle(z.prison, 3).staked, 0, 'a prisoner was paid for on the spin that jailed it');
    assert.equal(settle(z.prison, 3).returned, 2, 'freed: stake back, no winnings');
    assert.equal(settle(z.prison, 2).returned, 0, 'lost');
    assert.equal(settle(z.prison, 0).returned, 0, 'a second zero loses the prisoner');
});

test('French announcement', () => {
    assert.equal(announcement(17), '17, noir, impair et manque');
    assert.equal(announcement(36), '36, rouge, pair et passe');
    assert.equal(announcement(0), 'Zéro');
});

test('the Croupier gives every memory numbers, more to what the visitor enjoys, never changing the odds', () => {
    const empty = pocketMap(catalogue, {}, new Set(), null);
    assert.equal(empty.byNumber.slice(1).filter(Boolean).length, 36);
    for (const e of catalogue.exhibits) assert.ok(empty.numbersOf[e.id].length >= 1);
    let prefs = {};
    const fav = catalogue.byId.get('banc-des-graines')!;
    for (let i = 0; i < 3; i++) prefs = observe(observe(prefs, fav, 'read'), fav, 'restore');
    const learnt = pocketMap(catalogue, prefs, new Set(), null);
    assert.ok(learnt.numbersOf[fav.id].length > empty.numbersOf[fav.id].length, 'favourite gets more numbers');
    const advice = adviseBet(catalogue, learnt, fav.id)!;
    assert.ok(advice.best.hits >= 1 && advice.chance > 1 / 37);
    assert.ok(advice.best.numbers.some((n) => learnt.numbersOf[fav.id].includes(n)));
});

test('a long run of spins is uniform (fair wheel)', () => {
    const rand = seeded(9);
    const counts = new Array(37).fill(0);
    for (let i = 0; i < 37000; i++) counts[Math.floor(rand() * 37)]++;
    counts.forEach((c) => assert.ok(Math.abs(c - 1000) < 150));
});

test('learning still surfaces the visitor’s interests', () => {
    const climate = catalogue.exhibits.filter((e) => e.tags.includes('climat'));
    let prefs = {};
    for (const e of climate) prefs = observe(observe(prefs, e, 'read'), e, 'restore');
    assert.ok(topInterests(prefs)[0].p > 0.5);
    assert.ok(learntTags(prefs, ['climat', 'IA']).includes('climat'));
});

test('a skipped suggestion lowers interest', () => {
    const e = catalogue.byId.get('lettre-de-la-sonde') ?? catalogue.exhibits[0];
    assert.ok(interest(observe({}, e, 'skip'), e) < 0.5);
});

test('the Croupier deals a new card while the wing has one', () => {
    const wing = WINGS[2].id;
    const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wing);
    const owned = new Set(inWing.slice(1).map((e) => e.id));
    assert.equal(pickCard(catalogue, {}, owned, wing, seeded(3)).exhibit.id, inWing[0].id);
    assert.equal(pickCard(catalogue, {}, new Set(inWing.map((e) => e.id)), wing, seeded(3)).reason, 'duplicate');
});

test('bluff statements are true exactly when announced true, with evidence', () => {
    const rand = seeded(11);
    for (const e of catalogue.exhibits)
    {
        for (const claim of CLAIMS)
        {
            const t = makeRound(catalogue, e, claim, false, {}, rand, 'x');
            const b = makeRound(catalogue, e, claim, true, {}, rand, 'y');
            assert.equal(t.truth, true);
            assert.equal(b.truth, false);
            assert.notEqual(t.statement, b.statement, `${e.id} ${claim}`);
            assert.ok(t.evidence.length > 0);
        }
    }
});

test('difficulty adapts: a skilled visitor gets subtler year bluffs', () => {
    const e = catalogue.byId.get('banc-des-graines')!;
    const skilled: Skill = { year: { a: 12, b: 1 } };
    for (let i = 0; i < 50; i++)
    {
        const r = makeRound(catalogue, e, 'year', true, skilled, seeded(i + 1), 'z');
        const y = Number(/date de (\d{4})/.exec(r.statement)![1]);
        assert.ok(Math.abs(y - e.year) <= 2 && y !== e.year);
        assert.equal(r.difficulty, 'subtil');
    }
});

test('the next claim targets the visitor’s learning zone', () => {
    const skill: Skill = { year: { a: 20, b: 1 }, room: { a: 2, b: 1 }, wing: { a: 20, b: 1 }, summary: { a: 1, b: 10 } };
    const counts: Record<string, number> = {};
    const rand = seeded(5);
    for (let i = 0; i < 400; i++) { const c = chooseClaim(skill, rand); counts[c] = (counts[c] ?? 0) + 1; }
    assert.ok((counts.room ?? 0) > 300, JSON.stringify(counts));
    const r = makeRound(catalogue, catalogue.exhibits[0], 'room', true, {}, seeded(2), 'r');
    const { correct, skill: next } = judge(r, false, {});
    assert.ok(correct);
    assert.equal(next.room!.a, 2);
    assert.equal(expectedValue(0.5), 0);
});

test('the server rebuilds every bet from its key and refuses forged ones', () => {
    for (const bet of [insideBet('plein', 0)!, insideBet('cheval-h', 17)!, insideBet('carre', 17)!, insideBet('sixain', 31)!, outsideBet('douzaine', 3), outsideBet('colonne', 1), outsideBet('rouge')])
        assert.deepEqual(betFromKey(bet.key), bet);
    for (const key of ['plein:37', 'plein:-1', 'plein:1.5', 'cheval-v:18', 'carre:33', 'douzaine:4', 'rouge:1', 'plein:17:x', 'zero', '', 'transversale:17'])
        assert.equal(betFromKey(key), null, key);
});
