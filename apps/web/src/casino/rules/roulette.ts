// French roulette, as played on a real single-zero table: the wheel order, colours, the French
// layout, the inside and outside bets with their real payouts, and the « en prison » rule.
// Pure functions: the visit API (server or in-memory stand-in) settles spins with them, the tests check them.

/** Clockwise pocket order of a single-zero (European) wheel. */
export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26] as const;
export const POCKETS = WHEEL_ORDER.length; // 37
export const POCKET_DEG = 360 / POCKETS;

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export type Colour = 'rouge' | 'noir' | 'vert';

export function colourOf (n: number): Colour
{
    if (n === 0) return 'vert';
    return RED.has(n) ? 'rouge' : 'noir';
}

/** Angle of a pocket's centre on the rotor, degrees clockwise from the zero. */
export function pocketAngle (n: number): number
{
    return WHEEL_ORDER.indexOf(n as (typeof WHEEL_ORDER)[number]) * POCKET_DEG;
}

export type BetKind =
    | 'plein' | 'cheval-h' | 'cheval-v' | 'transversale' | 'carre' | 'sixain'
    | 'douzaine' | 'colonne' | 'rouge' | 'noir' | 'pair' | 'impair' | 'manque' | 'passe';

export const INSIDE_KINDS = ['plein', 'cheval-h', 'cheval-v', 'transversale', 'carre', 'sixain'] as const;
export type InsideKind = (typeof INSIDE_KINDS)[number];

/** Net payout « pour 1 ». */
export const PAYOUT: Record<BetKind, number> = {
    plein: 35, 'cheval-h': 17, 'cheval-v': 17, transversale: 11, carre: 8, sixain: 5,
    douzaine: 2, colonne: 2, rouge: 1, noir: 1, pair: 1, impair: 1, manque: 1, passe: 1
};

export const KIND_LABEL: Record<BetKind, string> = {
    plein: 'Plein', 'cheval-h': 'Cheval', 'cheval-v': 'Cheval', transversale: 'Transversale', carre: 'Carré', sixain: 'Sixain',
    douzaine: 'Douzaine', colonne: 'Colonne', rouge: 'Rouge', noir: 'Noir', pair: 'Pair', impair: 'Impair', manque: 'Manque', passe: 'Passe'
};

const SIMPLE: ReadonlySet<BetKind> = new Set<BetKind>(['rouge', 'noir', 'pair', 'impair', 'manque', 'passe']);
export const isSimpleChance = (k: BetKind): boolean => SIMPLE.has(k);

export interface Bet {
    /** Stable key of the box on the layout, e.g. "plein:17", "cheval-h:17", "douzaine:2". */
    key: string;
    kind: BetKind;
    numbers: number[];
    stake: number;
    label: string;
    /** A simple chance held by the zero, decided by the next spin. */
    prison?: boolean;
}

const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const street = (n: number): number[] => { const s = Math.ceil(n / 3); return [3 * s - 2, 3 * s - 1, 3 * s]; };

/** Build an inside bet from the number clicked on the layout. Returns null when the bet does not exist there. */
export function insideBet (kind: InsideKind, n: number): Omit<Bet, 'stake'> | null
{
    if (!Number.isInteger(n) || n < 0 || n > 36) return null;
    if (kind === 'plein') return { key: `plein:${n}`, kind, numbers: [n], label: `Plein ${n}` };
    if (n === 0) return null;
    switch (kind)
    {
        case 'cheval-h': // with the number to its right on the layout (next street)
            return n <= 33 ? { key: `cheval-h:${n}`, kind, numbers: [n, n + 3], label: `Cheval ${n}-${n + 3}` } : null;
        case 'cheval-v': // with the number above it (same street)
            return n % 3 !== 0 ? { key: `cheval-v:${n}`, kind, numbers: [n, n + 1], label: `Cheval ${n}-${n + 1}` } : null;
        case 'transversale': {
            const s = street(n);
            return { key: `transversale:${s[0]}`, kind, numbers: s, label: `Transversale ${s[0]}-${s[2]}` };
        }
        case 'carre': // n is the bottom-left corner of the square
            return n % 3 !== 0 && n <= 32 ? { key: `carre:${n}`, kind, numbers: [n, n + 1, n + 3, n + 4], label: `Carré ${n}-${n + 1}-${n + 3}-${n + 4}` } : null;
        case 'sixain': {
            const s = street(n);
            return s[0] <= 31 ? { key: `sixain:${s[0]}`, kind, numbers: [...s, ...street(s[0] + 3)], label: `Sixain ${s[0]}-${s[0] + 5}` } : null;
        }
    }
    return null;
}

export function outsideBet (kind: Exclude<BetKind, InsideKind>, which = 1): Omit<Bet, 'stake'>
{
    switch (kind)
    {
        case 'douzaine': {
            const names = ['', 'P12 (1-12)', 'M12 (13-24)', 'D12 (25-36)'];
            return { key: `douzaine:${which}`, kind, numbers: range(12 * which - 11, 12 * which), label: `Douzaine ${names[which]}` };
        }
        case 'colonne':
            return { key: `colonne:${which}`, kind, numbers: range(1, 36).filter((n) => (n - which) % 3 === 0), label: `Colonne ${which}` };
        case 'rouge': return { key: kind, kind, numbers: range(1, 36).filter((n) => RED.has(n)), label: 'Rouge' };
        case 'noir': return { key: kind, kind, numbers: range(1, 36).filter((n) => !RED.has(n)), label: 'Noir' };
        case 'pair': return { key: kind, kind, numbers: range(1, 36).filter((n) => n % 2 === 0), label: 'Pair' };
        case 'impair': return { key: kind, kind, numbers: range(1, 36).filter((n) => n % 2 === 1), label: 'Impair' };
        case 'manque': return { key: kind, kind, numbers: range(1, 18), label: 'Manque (1-18)' };
        case 'passe': return { key: kind, kind, numbers: range(19, 36), label: 'Passe (19-36)' };
    }
}

/**
 * Rebuild a bet from its layout key ("plein:17", "douzaine:2", "rouge"…). The server uses this so
 * the numbers a bet covers never come from the browser. Returns null for an unknown key.
 */
export function betFromKey (key: string): Omit<Bet, 'stake'> | null
{
    const parts = key.split(':');
    if (parts.length > 2) return null;
    const [kind, raw] = parts;
    const n = raw === undefined ? NaN : Number(raw);
    if ((INSIDE_KINDS as readonly string[]).includes(kind))
    {
        const bet = raw !== undefined && /^\d{1,2}$/.test(raw) ? insideBet(kind as InsideKind, n) : null;
        return bet && bet.key === key ? bet : null;
    }
    if (kind === 'douzaine' || kind === 'colonne') return (n === 1 || n === 2 || n === 3) && raw === String(n) ? outsideBet(kind, n) : null;
    if (raw === undefined && (SIMPLE as ReadonlySet<string>).has(kind)) return outsideBet(kind as Exclude<BetKind, InsideKind>);
    return null;
}

export type Outcome = 'gagne' | 'perdu' | 'prison' | 'libere';

export interface Settlement {
    /** Tokens returned to the player: winning stakes plus winnings, and freed prisoners. */
    returned: number;
    /** New chips played this spin (prisoners were paid for on an earlier spin). */
    staked: number;
    outcomes: Array<{ bet: Bet; outcome: Outcome; amount: number }>;
    /** Simple chances put « en prison » by a zero, carried to the next spin. */
    prison: Bet[];
}

/**
 * Settle the bets on the table for the winning number. On a zero, simple chances go « en prison »:
 * the next spin frees them (stake back, no winnings) if they win, otherwise they are lost.
 * A prisoner caught by a second zero is lost.
 */
export function settle (bets: readonly Bet[], n: number): Settlement
{
    const out: Settlement = { returned: 0, staked: 0, outcomes: [], prison: [] };
    for (const bet of bets)
    {
        if (!bet.prison) out.staked += bet.stake;
        const hit = bet.numbers.includes(n);
        if (bet.prison)
        {
            if (hit) { out.returned += bet.stake; out.outcomes.push({ bet, outcome: 'libere', amount: bet.stake }); }
            else out.outcomes.push({ bet, outcome: 'perdu', amount: 0 });
            continue;
        }
        if (hit)
        {
            const amount = bet.stake * (PAYOUT[bet.kind] + 1);
            out.returned += amount;
            out.outcomes.push({ bet, outcome: 'gagne', amount });
        }
        else if (n === 0 && isSimpleChance(bet.kind))
        {
            out.prison.push({ ...bet, prison: true });
            out.outcomes.push({ bet, outcome: 'prison', amount: 0 });
        }
        else out.outcomes.push({ bet, outcome: 'perdu', amount: 0 });
    }
    return out;
}

/** The croupier's announcement, as at a French table: « 17, noir, impair et manque ». */
export function announcement (n: number): string
{
    if (n === 0) return 'Zéro';
    return `${n}, ${colourOf(n)}, ${n % 2 === 0 ? 'pair' : 'impair'} et ${n <= 18 ? 'manque' : 'passe'}`;
}

/** House edge of every bet on a single-zero wheel (simple chances are lower with « en prison »). */
export const HOUSE_EDGE = 1 / POCKETS;

export function expectedReturnPerToken (kind: BetKind): number
{
    const covered = kind === 'plein' ? 1 : kind.startsWith('cheval') ? 2 : kind === 'transversale' ? 3 : kind === 'carre' ? 4 : kind === 'sixain' ? 6 : kind === 'douzaine' || kind === 'colonne' ? 12 : 18;
    return (covered / POCKETS) * (PAYOUT[kind] + 1) - 1;
}

/** Uniform draw of a pocket from 0 to 36 (crypto when available). */
export function drawNumber (): number
{
    if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto)
    {
        const buf = new Uint32Array(1);
        const limit = Math.floor(0x100000000 / POCKETS) * POCKETS;
        do crypto.getRandomValues(buf); while (buf[0] >= limit);
        return buf[0] % POCKETS;
    }
    return Math.floor(Math.random() * POCKETS);
}
