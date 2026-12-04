// Run with: npm run test:ai -w @musea/web
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalogue, wingForYear, WINGS } from '@musea/shared';
import { observe, wingOdds, wheelArcs, drawWing, wingAtAngle, pickCard, interest, topInterests, FLOOR, learntTags } from './croupier.ts';
import { chooseClaim, makeRound, judge, CLAIMS, expectedValue, type Skill } from './bluff.ts';

const read = (n: string): unknown => JSON.parse(readFileSync(new URL(`../../../../content/${n}`, import.meta.url), 'utf8'));
const catalogue = buildCatalogue(read('exhibits.json'), read('tours.json'));
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('odds sum to 1 and respect the floor', () => {
    const odds = wingOdds(catalogue, {}, new Set(), null);
    assert.ok(Math.abs(odds.reduce((a, o) => a + o.p, 0) - 1) < 1e-9);
    odds.forEach((o) => assert.ok(o.p >= FLOOR - 1e-9));
    odds.forEach((o) => assert.ok(Math.abs(o.p - 0.25) < 1e-9), 'no evidence → uniform');
});

test('behaviour moves the wheel towards what the visitor enjoys', () => {
    const climate = catalogue.exhibits.filter((e) => e.tags.includes('climat'));
    let prefs = {};
    for (const e of climate) prefs = observe(observe(prefs, e, 'read'), e, 'restore');
    const odds = wingOdds(catalogue, prefs, new Set(), null);
    const climateWing = wingForYear(catalogue.byId.get('banc-des-graines')!.year)!.id;
    const top = [...odds].sort((a, b) => b.p - a.p)[0];
    assert.equal(top.wingId, climateWing);
    assert.ok(topInterests(prefs)[0].p > 0.5);
    assert.ok(learntTags(prefs, ['climat', 'IA']).includes('climat'));
});

test('a skipped suggestion lowers interest', () => {
    const e = catalogue.byId.get('sonde-lettre') ?? catalogue.exhibits[0];
    assert.ok(interest(observe({}, e, 'skip'), e) < 0.5);
});

test('curator boost doubles a wing score and wings with nothing new keep the floor only', () => {
    const owned = new Set(catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === WINGS[0].id).map((e) => e.id));
    const odds = wingOdds(catalogue, {}, owned, WINGS[1].id);
    assert.ok(Math.abs(odds[0].p - FLOOR) < 1e-9);
    assert.ok(odds[1].p > odds[2].p);
});

test('the drawn wheel is the distribution: every spin lands inside its wing slice', () => {
    const odds = wingOdds(catalogue, {}, new Set(), WINGS[2].id);
    const arcs = wheelArcs(odds);
    assert.ok(Math.abs(arcs[arcs.length - 1].end - 360) < 1e-9);
    const rand = seeded(7);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 20000; i++)
    {
        const r = drawWing(odds, rand);
        assert.equal(wingAtAngle(arcs, r.angle), r.wingId);
        counts[r.wingId] = (counts[r.wingId] ?? 0) + 1;
    }
    for (const o of odds) assert.ok(Math.abs(counts[o.wingId] / 20000 - o.p) < 0.015, `${o.wingId}`);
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
