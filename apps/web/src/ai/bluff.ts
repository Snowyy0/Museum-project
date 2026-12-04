import { WINGS, ROOM_KEYS, ROOM_LABELS, FIRST_YEAR, LAST_YEAR, wingForYear, type Catalogue, type Exhibit } from '@musea/shared';
import { mean, update, type Beta, type Rand } from './beta.ts';

/*
 * « Vrai ou Bluff ? » · the Croupier plays against the visitor.
 * It states a fact about an exhibit, taken from the catalogue, and bluffs half of the time by
 * changing one detail. It tracks the visitor's skill per kind of claim and aims each new claim
 * where the visitor is expected to succeed about 65 % of the time (hard enough to be a game,
 * easy enough to learn). The size of a bluff also adapts: a skilled visitor gets subtler lies.
 * Every answer comes with the evidence from the plaque, so the game teaches the collection.
 */

export const CLAIMS = ['year', 'room', 'wing', 'summary'] as const;
export type Claim = (typeof CLAIMS)[number];
export type Skill = Readonly<Partial<Record<Claim, Beta>>>;

export const CLAIM_LABELS: Record<Claim, string> = { year: 'les dates', room: 'les salles', wing: 'les ailes', summary: 'les histoires' };
export const BLUFF_RATE = 0.5;
export const TARGET_SUCCESS = 0.65;

export interface BluffRound {
    id: string;
    exhibitId: string;
    claim: Claim;
    statement: string;
    truth: boolean;
    evidence: string;
    difficulty: 'facile' | 'moyen' | 'subtil';
    /** Predicted chance that the visitor answers correctly, as the model sees it before the answer. */
    predicted: number;
}

export function predicted (skill: Skill, claim: Claim): number
{
    return mean(skill[claim]);
}

/** Adaptive difficulty: the claim whose predicted success is closest to the target, with a little noise. */
export function chooseClaim (skill: Skill, rand: Rand): Claim
{
    let best: Claim = 'year';
    let bestScore = -Infinity;
    for (const c of CLAIMS)
    {
        const score = -Math.abs(predicted(skill, c) - TARGET_SUCCESS) + rand() * 0.12;
        if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
}

/** Prefer exhibits the visitor has already opened, so the game rewards reading. */
export function chooseExhibit (catalogue: Catalogue, opened: readonly string[], recent: readonly string[], rand: Rand): Exhibit
{
    const pool = catalogue.exhibits.filter((e) => !recent.includes(e.id));
    const read = pool.filter((e) => opened.includes(e.id));
    const from = read.length > 0 && rand() < 0.8 ? read : pool.length > 0 ? pool : catalogue.exhibits;
    return from[Math.floor(rand() * from.length)];
}

function pick<T> (items: readonly T[], rand: Rand): T
{
    return items[Math.floor(rand() * items.length)];
}

export function makeRound (catalogue: Catalogue, exhibit: Exhibit, claim: Claim, bluff: boolean, skill: Skill, rand: Rand, id: string): BluffRound
{
    const p = predicted(skill, claim);
    const difficulty: BluffRound['difficulty'] = p > 0.7 ? 'subtil' : p > 0.45 ? 'moyen' : 'facile';
    const wing = wingForYear(exhibit.year)!;
    const t = `« ${exhibit.title} »`;
    let statement = '';
    let evidence = '';
    switch (claim)
    {
        case 'year': {
            let year = exhibit.year;
            if (bluff)
            {
                const span = difficulty === 'subtil' ? [1, 2] : difficulty === 'moyen' ? [2, 4] : [4, 8];
                const options: number[] = [];
                for (let d = span[0]; d <= span[1]; d++) for (const y of [exhibit.year - d, exhibit.year + d]) if (y >= FIRST_YEAR && y <= LAST_YEAR) options.push(y);
                year = pick(options, rand);
            }
            statement = `${t} date de ${year}.`;
            evidence = `La plaque indique ${exhibit.year}.`;
            break;
        }
        case 'room': {
            const room = bluff ? pick(ROOM_KEYS.filter((r) => r !== exhibit.room), rand) : exhibit.room;
            statement = `${t} est exposé en salle ${ROOM_LABELS[room]}.`;
            evidence = `La plaque indique la salle ${ROOM_LABELS[exhibit.room]}.`;
            break;
        }
        case 'wing': {
            const i = WINGS.indexOf(wing);
            const others = WINGS.filter((w) => w !== wing);
            const near = others.filter((w) => Math.abs(WINGS.indexOf(w) - i) === 1);
            const w = bluff ? pick(difficulty === 'facile' ? others : near, rand) : wing;
            statement = `${t} se trouve dans l’aile ${w.from}–${w.to}, « ${w.title} ».`;
            evidence = `Il est exposé dans l’aile ${wing.from}–${wing.to} (année ${exhibit.year}).`;
            break;
        }
        case 'summary': {
            let summary = exhibit.summary;
            if (bluff)
            {
                const sameWing = catalogue.exhibits.filter((e) => e.id !== exhibit.id && wingForYear(e.year) === wing);
                const others = catalogue.exhibits.filter((e) => e.id !== exhibit.id);
                summary = pick(difficulty === 'facile' || sameWing.length === 0 ? others : sameWing, rand).summary;
            }
            statement = `${t} : ${summary}`;
            evidence = `La plaque résume : ${exhibit.summary}`;
            break;
        }
    }
    return { id, exhibitId: exhibit.id, claim, statement, truth: !bluff, evidence, difficulty, predicted: p };
}

export function judge (round: BluffRound, saysTrue: boolean, skill: Skill): { correct: boolean; skill: Skill }
{
    const correct = saysTrue === round.truth;
    return { correct, skill: { ...skill, [round.claim]: update(skill[round.claim], correct ? 1 : 0, correct ? 0 : 1) } };
}

/** Expected tokens per bet with a 1-token stake: win +1, lose −1. */
export function expectedValue (pSuccess: number): number
{
    return pSuccess * 1 + (1 - pSuccess) * -1;
}
