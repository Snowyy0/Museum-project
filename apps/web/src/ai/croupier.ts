import { ROOM_LABELS, wingForYear, type Catalogue, type Exhibit, type WingId, type RoomKey } from '@musea/shared';
import { mean, evidence, update, type Beta, type Rand } from './beta.ts';
import { WHEEL_ORDER, INSIDE_KINDS, insideBet, PAYOUT, POCKETS, KIND_LABEL, type Bet } from './roulette.ts';

/*
 * Le Croupier · preference model.
 * Each feature (an exhibit tag, or its room) holds a Beta belief that the visitor enjoys it.
 * Behaviour in the museum updates it: opening a plaque, reading it for a while, restoring it,
 * skipping a suggestion, winning a bluff about it. Nothing leaves the browser.
 * The model never touches the odds: the roulette wheel stays fair (1/37 per number). It decides
 * which memory each number reveals, and advises the visitor on bets that reach a chosen memory.
 */

export type Prefs = Readonly<Record<string, Beta>>;
export type Signal = 'open' | 'read' | 'restore' | 'skip' | 'quick-close' | 'bluff-win';

const GAIN: Record<Signal, [number, number]> = {
    open: [0.5, 0], read: [1, 0], restore: [1, 0], skip: [0, 0.6], 'quick-close': [0, 0.5], 'bluff-win': [0.3, 0]
};

/** Sharpness of personalisation: a memory 0.1 more interesting gets e^(0.1 × 12) ≈ 3.3 × the numbers. */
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

// ---- Real roulette: the wheel is fair (every number 1/37). The Croupier personalises what each
// number reveals: memories the visitor is likely to enjoy receive more of the 36 numbers.


export interface PocketMap {
    /** exhibitId for each number 1–36 (index = number); index 0 is the zero (« zéro du temps », surprise). */
    byNumber: string[];
    /** Numbers held by each exhibit. */
    numbersOf: Record<string, number[]>;
}

export function pocketMap (catalogue: Catalogue, prefs: Prefs, owned: ReadonlySet<string>, boostWing: string | null): PocketMap
{
    const exhibits = [...catalogue.exhibits];
    const weight = (e: Exhibit): number => {
        const w = owned.has(e.id) ? 0.35 : Math.exp(SHARPNESS * (interest(prefs, e) - 0.5));
        return w * (boostWing && wingForYear(e.year)?.id === boostWing ? 2 : 1);
    };
    const total = exhibits.reduce((a, e) => a + weight(e), 0);
    // Every memory keeps at least one number; the rest is shared by weight (largest remainder).
    const free = 36 - exhibits.length;
    const raw = exhibits.map((e) => (free * weight(e)) / total);
    const counts = raw.map((r) => 1 + Math.floor(r));
    let left = 36 - counts.reduce((a, b) => a + b, 0);
    raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i).forEach(({ i }) => { if (left > 0) { counts[i]++; left--; } });
    // Deal numbers in wheel order, round-robin, so each memory's numbers are spread round the rim.
    const byNumber: string[] = new Array(37).fill('');
    const numbersOf: Record<string, number[]> = Object.fromEntries(exhibits.map((e) => [e.id, []]));
    const remaining = [...counts];
    let k = 0;
    for (const n of WHEEL_ORDER)
    {
        if (n === 0) continue;
        while (remaining[k % exhibits.length] === 0) k++;
        const idx = k % exhibits.length;
        byNumber[n] = exhibits[idx].id;
        numbersOf[exhibits[idx].id].push(n);
        remaining[idx]--;
        k++;
    }
    return { byNumber, numbersOf };
}

export interface BetAdvice {
    exhibitId: string;
    numbers: number[];
    /** Chance that the next spin reveals this memory (its numbers, plus 1/12 of the zero). */
    chance: number;
    /** The single bet covering the most of its numbers (cheapest way to back it). */
    best: Omit<Bet, 'stake'> & { hits: number; payout: number };
    explanation: string;
}

/** Croupier's advice: how to back a memory on the layout, with the true odds of each option. */
export function adviseBet (catalogue: Catalogue, map: PocketMap, exhibitId: string): BetAdvice | null
{
    const numbers = map.numbersOf[exhibitId] ?? [];
    const exhibit = catalogue.byId.get(exhibitId);
    if (!exhibit || numbers.length === 0) return null;
    const candidates: Array<Omit<Bet, 'stake'> & { hits: number; payout: number }> = [];
    for (const kind of INSIDE_KINDS)
    {
        for (let n = 1; n <= 36; n++)
        {
            const bet = insideBet(kind, n);
            if (!bet) continue;
            const hits = bet.numbers.filter((x) => numbers.includes(x)).length;
            if (hits > 0) candidates.push({ ...bet, hits, payout: PAYOUT[kind] });
        }
    }
    // Most of its numbers first, then the highest payout (fewest numbers covered).
    candidates.sort((a, b) => b.hits - a.hits || b.payout - a.payout);
    const best = candidates[0];
    const chance = numbers.length / POCKETS + 1 / POCKETS / catalogue.exhibits.length;
    const pct = (p: number): string => `${Math.round(p * 1000) / 10} %`;
    const explanation = `« ${exhibit.title} » sort sur ${numbers.length} numéro${numbers.length > 1 ? 's' : ''} (${numbers.join(', ')}) : ${pct(chance)} par lancer. `
        + `${KIND_LABEL[best.kind]} ${best.numbers.join('-')} en couvre ${best.hits} et paie ${best.payout} pour 1 (chance de gain ${pct(best.numbers.length / POCKETS)}). `
        + `Quelle que soit la mise, la roue garde 1/37 de ce que tu joues en moyenne : elle ne change pas les chances, seulement le gain.`;
    return { exhibitId, numbers, chance, best, explanation };
}
