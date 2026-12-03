import { WINGS, ROOM_LABELS, wingForYear, type Catalogue, type Exhibit, type WingId, type RoomKey } from '@musea/shared';
import { mean, evidence, update, type Beta, type Rand } from './beta.ts';

/*
 * Le Croupier · preference model.
 * Each feature (an exhibit tag, or its room) holds a Beta belief that the visitor enjoys it.
 * Behaviour in the museum updates it: opening a plaque, reading it for a while, restoring it,
 * skipping a suggestion, winning a bluff about it. Nothing leaves the browser.
 * The model reshapes the Roulette du Temps: each wing's slice is sized by a softmax of how much the
 * visitor is likely to enjoy its cards not yet collected, with a floor so every wing stays possible.
 */

export type Prefs = Readonly<Record<string, Beta>>;
export type Signal = 'open' | 'read' | 'restore' | 'skip' | 'quick-close' | 'bluff-win';

const GAIN: Record<Signal, [number, number]> = {
    open: [0.5, 0], read: [1, 0], restore: [1, 0], skip: [0, 0.6], 'quick-close': [0, 0.5], 'bluff-win': [0.3, 0]
};

/** Minimum share of the wheel for each wing (exploration). 4 × 10 % = 40 % is never personalised. */
export const FLOOR = 0.1;
/** Sharpness of personalisation: a wing 0.1 more interesting gets e^(0.1 × 12) ≈ 3.3 × the share. */
export const SHARPNESS = 12;
/** Probability that the card is the best match rather than a surprise from the same wing. */
export const BEST_MATCH = 0.75;

export const roomFeature = (room: RoomKey): string => `salle:${room}`;

export function features (e: Exhibit): string[]
{
    return [...e.tags, roomFeature(e.room)];
}

export function featureLabel (f: string): string
{
    return f.startsWith('salle:') ? ROOM_LABELS[f.slice(6) as RoomKey] : f;
}

export function observe (prefs: Prefs, exhibit: Exhibit, signal: Signal): Prefs
{
    const [s, f] = GAIN[signal];
    const next: Record<string, Beta> = { ...prefs };
    for (const feat of features(exhibit)) next[feat] = update(prefs[feat], s, f);
    return next;
}

/** Expected enjoyment of an exhibit: mean belief over its features. */
export function interest (prefs: Prefs, e: Exhibit): number
{
    const fs = features(e);
    return fs.reduce((acc, f) => acc + mean(prefs[f]), 0) / fs.length;
}

export interface WingOdds { wingId: WingId; p: number; fresh: number; boosted: boolean }

export function wingOdds (catalogue: Catalogue, prefs: Prefs, owned: ReadonlySet<string>, boostWing: string | null): WingOdds[]
{
    const raw = WINGS.map((w) => {
        const fresh = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === w.id && !owned.has(e.id));
        const avg = fresh.length ? fresh.reduce((a, e) => a + interest(prefs, e), 0) / fresh.length : 0;
        const score = fresh.length ? Math.exp(SHARPNESS * (avg - 0.5)) : 0;
        const boosted = boostWing === w.id;
        return { wingId: w.id, fresh: fresh.length, boosted, score: score * (boosted ? 2 : 1) };
    });
    const total = raw.reduce((a, r) => a + r.score, 0);
    const free = 1 - FLOOR * WINGS.length;
    return raw.map((r) => ({
        wingId: r.wingId, fresh: r.fresh, boosted: r.boosted,
        p: total > 0 ? FLOOR + (free * r.score) / total : 1 / WINGS.length
    }));
}

/** The card the Croupier deals from a wing: the best match among new cards, or a surprise. */
export function pickCard (catalogue: Catalogue, prefs: Prefs, owned: ReadonlySet<string>, wingId: WingId, rand: Rand): { exhibit: Exhibit; reason: 'match' | 'surprise' | 'duplicate' }
{
    const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wingId);
    const fresh = inWing.filter((e) => !owned.has(e.id));
    if (fresh.length === 0) return { exhibit: inWing[Math.floor(rand() * inWing.length)], reason: 'duplicate' };
    const ranked = [...fresh].sort((a, b) => interest(prefs, b) - interest(prefs, a) || a.id.localeCompare(b.id));
    if (ranked.length === 1 || rand() < BEST_MATCH) return { exhibit: ranked[0], reason: 'match' };
    return { exhibit: ranked[1 + Math.floor(rand() * (ranked.length - 1))], reason: 'surprise' };
}

export interface Interest { feature: string; label: string; p: number; evidence: number }

export function topInterests (prefs: Prefs, n = 4): Interest[]
{
    return Object.entries(prefs)
        .filter(([, v]) => evidence(v) > 0)
        .map(([feature, v]) => ({ feature, label: featureLabel(feature), p: mean(v), evidence: evidence(v) }))
        .sort((a, b) => b.p - a.p || b.evidence - a.evidence)
        .slice(0, n);
}

/** Tags the curator can use, learnt from behaviour (rooms are excluded: the curator works on tags). */
export function learntTags (prefs: Prefs, allowed: readonly string[], n = 3): string[]
{
    return topInterests(prefs, 20).filter((i) => !i.feature.startsWith('salle:') && allowed.includes(i.feature) && i.p > 0.5).slice(0, n).map((i) => i.feature);
}

// Wheel geometry shared by the draw, the spin and the animation: each wing has two opposite
// slices, each of size p × 180°, so the drawn wheel is exactly the probability distribution.

export interface Arc { wingId: WingId; start: number; end: number }

export function wheelArcs (odds: readonly WingOdds[]): Arc[]
{
    const arcs: Arc[] = [];
    let at = 0;
    for (let half = 0; half < 2; half++)
    {
        for (const o of odds)
        {
            const size = o.p * 180;
            arcs.push({ wingId: o.wingId, start: at, end: at + size });
            at += size;
        }
    }
    return arcs;
}

/** Draw a wing with its odds, then a uniform angle inside one of its slices (degrees clockwise from the top). */
export function drawWing (odds: readonly WingOdds[], rand: Rand): { wingId: WingId; angle: number }
{
    let r = rand();
    let chosen = odds[odds.length - 1];
    for (const o of odds) { if (r < o.p) { chosen = o; break; } r -= o.p; }
    const arcs = wheelArcs(odds).filter((a) => a.wingId === chosen.wingId);
    const arc = arcs[Math.floor(rand() * arcs.length)];
    const margin = Math.min(3, (arc.end - arc.start) / 4);
    return { wingId: chosen.wingId, angle: arc.start + margin + rand() * (arc.end - arc.start - 2 * margin) };
}

export function wingAtAngle (arcs: readonly Arc[], angle: number): WingId
{
    const a = ((angle % 360) + 360) % 360;
    return (arcs.find((x) => a >= x.start && a < x.end) ?? arcs[arcs.length - 1]).wingId;
}
