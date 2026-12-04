import { catalogue } from '@musea/shared/content';
import { store, announce } from '../state/store';
import { fetchVisit, isMemoryVisit, newOperationId, VisitError } from '../api/visitApi';
import { guideNoToken } from '../guide';
import { pocketMap, interest, type PocketMap } from './rules/croupier';
import { insideBet, announcement, type Bet } from './rules/roulette';
import { spinRouletteOperation } from './api';
import { casino, available } from './state';
import { casinoBus } from './bus';
import { requestFeedback } from './feedbackEvents';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;
const plural = (n: number): string => (n > 1 ? 's' : '');

/** Which memory each number reveals right now (the Croupier's personalisation). */
export function currentPocketMap (): PocketMap
{
    const s = store.get();
    return pocketMap(catalogue, casino.get().prefs, new Set(s.cards.map((c) => c.exhibitId)), s.boostWing);
}

/** Memories ranked by how many numbers they hold, then by the Croupier's estimate of interest. */
export function rankedMemories (map: PocketMap = currentPocketMap())
{
    const prefs = casino.get().prefs;
    return [...catalogue.exhibits].sort((a, b) =>
        (map.numbersOf[b.id]?.length ?? 0) - (map.numbersOf[a.id]?.length ?? 0) || interest(prefs, b) - interest(prefs, a) || a.id.localeCompare(b.id));
}

/** The memory the Croupier suggests: the best placed card the visitor does not own yet. */
export function suggestedMemory (map: PocketMap = currentPocketMap()): string
{
    const owned = new Set(store.get().cards.map((c) => c.exhibitId));
    const ranked = rankedMemories(map);
    return (ranked.find((e) => !owned.has(e.id)) ?? ranked[0]).id;
}

/** One-token play when the layout is empty: a plein on a number of the suggested memory. */
export function quickBet (map: PocketMap = currentPocketMap()): Omit<Bet, 'stake'>
{
    const n = map.numbersOf[suggestedMemory(map)]?.[0] ?? 17;
    return insideBet('plein', n)!;
}

function resultText (r: { number: number; settlement: { staked: number; returned: number }; exhibitId: string; rarity: keyof typeof RARITY_FR; jackpot: string | null }): string
{
    const ex = catalogue.byId.get(r.exhibitId);
    const net = r.settlement.returned - r.settlement.staked;
    const money = r.settlement.returned > 0 ? `${r.settlement.returned} jeton${plural(r.settlement.returned)} rendu${plural(r.settlement.returned)}` : 'mises perdues';
    return `Le croupier annonce : ${announcement(r.number)}. ${money} (${net >= 0 ? '+' : '−'}${Math.abs(net)}). `
        + `Carte ${RARITY_FR[r.rarity]} : ${ex ? `${ex.title}, ${ex.year}` : 'souvenir indisponible'}.`
        + `${r.jackpot ? ' Brelan d’aile : un jeton de plus.' : ''} Il te reste ${store.get().balance} jeton${plural(store.get().balance)}.`;
}

/**
 * Launch the ball. Uses the chips on the layout; with none, the Croupier plays one token on a
 * number of the memory it suggests. The visit API draws the number; the casino scene, if shown,
 * animates the ball into that pocket before the HTML table shows the result.
 */
export async function spinRoulette (): Promise<void>
{
    if (casino.get().spinning) return;
    casino.set({ spinning: true, message: null });
    await fetchVisit();
    let s = casino.get();
    let laid: readonly Bet[] = s.pending?.bets ?? s.bets;
    if (!s.pending && laid.length === 0 && s.prison.length === 0)
    {
        if (available() < 1)
        {
            requestFeedback('error');
            casino.set({ spinning: false, message: 'Il te faut un jeton Mémoire pour lancer la roue. Restaure un souvenir pour en gagner un.' });
            announce('Il te faut un jeton Mémoire pour lancer la roue.');
            guideNoToken();
            return;
        }
        const bet = quickBet();
        laid = [{ ...bet, stake: 1 }];
        casino.set({ bets: laid });
        const memory = catalogue.byId.get(currentPocketMap().byNumber[bet.numbers[0]] ?? '');
        announce(`Le Croupier pose 1 jeton : ${bet.label}${memory ? `, un numéro de « ${memory.title} »` : ''}.`);
    }
    s = casino.get();
    const op = s.pending ?? { id: newOperationId(), bets: laid, pockets: currentPocketMap().byNumber };
    casino.set({ pending: op, phase: 'rien', error: null });
    announce('Rien ne va plus. La bille tourne…');
    try
    {
        const result = await spinRouletteOperation(op.id, op.bets.map((b) => ({ key: b.key, stake: b.stake })), op.pockets);
        await new Promise<void>((resolve) => {
            if (!casinoBus.listening('spin')) { resolve(); return; }
            // Safety net only: the scene answers when the ball has landed and the card is shown.
            const timer = window.setTimeout(() => done(), 20000);
            const off = casinoBus.on('spin-done', (id) => done(id));
            function done (id?: string): void
            {
                if (id !== undefined && id !== op.id) return;
                window.clearTimeout(timer);
                off();
                resolve();
            }
            casinoBus.emit('spin', result);
        });
        casino.set((st) => ({
            spinning: false, phase: 'jeux', pending: null, result,
            bets: [], lastBets: op.bets,
            ...(!isMemoryVisit() && {
                prison: result.prison,
                history: [result.number, ...st.history].slice(0, 12),
                jackpots: result.jackpot && !st.jackpots.includes(result.jackpot) ? [...st.jackpots, result.jackpot] : st.jackpots
            })
        }));
        announce(resultText(result));
    }
    catch (error)
    {
        const insufficient = error instanceof VisitError && error.code === 'INSUFFICIENT_TOKENS';
        requestFeedback('error');
        casino.set({
            spinning: false, phase: 'jeux', pending: insufficient ? null : op,
            error: insufficient
                ? 'La table n’a pas assez de jetons pour ces mises. Retire des jetons ou restaure un souvenir.'
                : 'La roue n’a pas répondu. Réessaie pour reprendre le même tirage.'
        });
    }
}
