import { catalogue } from '@musea/shared/content';
import { announce } from '../state/store';
import { VisitError, newOperationId } from '../api/visitApi';
import { chooseClaim, chooseExhibit, makeRound, judge, BLUFF_RATE } from './rules/bluff';
import type { Bet, InsideKind } from './rules/roulette';
import { settleBluff, TABLE_LIMIT } from './api';
import { casino, available, signal } from './state';
import { casinoBus } from './bus';
import { requestFeedback } from './feedbackEvents';

// Chips on the French layout. Laying a chip reserves it from the balance shown to the visitor;
// the visit API takes it only when the ball is launched. Prisoners stay until the next spin.

const plural = (n: number): string => (n > 1 ? 's' : '');

function setMessage (message: string | null): void
{
    casino.set({ message });
}

export function placeBet (bet: Omit<Bet, 'stake'> | null, chip: number = casino.get().chip): boolean
{
    const s = casino.get();
    if (!bet) { setMessage('Cette mise n’existe pas à cet endroit du tapis.'); return false; }
    if (s.phase === 'rien' || s.spinning) { setMessage('Rien ne va plus : attends le prochain « Faites vos jeux ».'); return false; }
    if (s.pending) { setMessage('Un lancer attend encore la réponse de la table : réessaie-le avant de changer les mises.'); return false; }
    if (s.prison.some((b) => b.key === bet.key)) { setMessage('Cette chance simple est en prison jusqu’au prochain lancer.'); return false; }
    if (available() < chip)
    {
        setMessage(`Il te faut ${chip} jeton${plural(chip)} libre${plural(chip)} pour cette mise. Restaure un souvenir pour en gagner.`);
        requestFeedback('error');
        return false;
    }
    const existing = s.bets.find((b) => b.key === bet.key);
    const total = (existing?.stake ?? 0) + chip;
    if (total > TABLE_LIMIT) { setMessage(`Limite de la table : ${TABLE_LIMIT} jetons par case.`); return false; }
    const bets = existing
        ? s.bets.map((b) => (b.key === bet.key ? { ...b, stake: total } : b))
        : [...s.bets, { ...bet, stake: chip }];
    casino.set({ bets, message: null, error: null });
    requestFeedback('chip');
    announce(`${bet.label} : ${total} jeton${plural(total)}.`);
    return true;
}

export function removeBet (key: string): void
{
    const s = casino.get();
    const bet = s.bets.find((b) => b.key === key);
    if (!bet || s.phase === 'rien' || s.spinning || s.pending) return;
    casino.set({ bets: s.bets.filter((b) => b.key !== key), message: null });
    announce(`${bet.label} retirée.`);
}

export function clearBets (): void
{
    const s = casino.get();
    if (s.phase === 'rien' || s.spinning || s.pending) return;
    const back = s.bets.reduce((a, b) => a + b.stake, 0);
    if (back === 0) return;
    casino.set({ bets: [], message: null });
    announce(`Mises retirées : ${back} jeton${plural(back)} rendu${plural(back)}.`);
}

/** « Même mise » : put the last spin's chips back on the layout. */
export function rebet (): void
{
    const s = casino.get();
    const total = s.lastBets.reduce((a, b) => a + b.stake, 0);
    if (total === 0) { setMessage('Aucune mise précédente à rejouer.'); return; }
    if (s.phase === 'rien' || s.spinning || s.pending) return;
    if (available() + s.bets.reduce((a, b) => a + b.stake, 0) < total) { setMessage(`Il faut ${total} jetons pour rejouer les mêmes mises.`); return; }
    casino.set({ bets: s.lastBets.filter((b) => !s.prison.some((p) => p.key === b.key)).map((b) => ({ ...b, prison: undefined })), message: null });
    requestFeedback('chip');
    announce(`Mêmes mises : ${total} jeton${plural(total)} sur le tapis.`);
}

export function setChip (chip: 1 | 5 | 10): void
{
    casino.set({ chip });
    announce(`Jeton de ${chip}.`);
}

export function setKind (kind: InsideKind): void
{
    casino.set({ kind });
}

// ---- « Vrai ou Bluff ? »: the Croupier deals a claim, the visitor calls it, the plaque settles it.
// STAND-IN: a real server should generate the round and keep `truth` until the answer.

export function dealBluff (): void
{
    const s = casino.get();
    if (s.table.round && !s.table.outcome) { announce('Une affirmation attend déjà ta réponse : V pour vrai, B pour bluff.'); return; }
    const exhibit = chooseExhibit(catalogue, s.opened, s.bluff.recent, Math.random);
    const claim = chooseClaim(s.skill, Math.random);
    const round = makeRound(catalogue, exhibit, claim, Math.random() < BLUFF_RATE, s.skill, Math.random, newOperationId());
    casino.set({
        table: { round, staked: s.table.staked && available() > 0, outcome: null, error: null },
        bluff: { ...s.bluff, recent: [...s.bluff.recent, exhibit.id].slice(-4) }
    });
    casinoBus.emit('bluff-deal');
    announce(`Le Croupier affirme : ${round.statement} Vrai ou bluff ?`);
}

export function setStake (staked: boolean): void
{
    const s = casino.get();
    if (staked && available() < 1) { casino.set({ table: { ...s.table, error: 'Il te faut un jeton Mémoire libre pour miser. Tu peux jouer pour l’honneur.' } }); return; }
    casino.set({ table: { ...s.table, staked, error: null } });
    if (staked) requestFeedback('chip');
}

export async function answerBluff (saysTrue: boolean): Promise<void>
{
    const s = casino.get();
    const round = s.table.round;
    if (!round || s.table.outcome) { announce('Demande d’abord une nouvelle donne (touche N).'); return; }
    const { correct, skill } = judge(round, saysTrue, s.skill);
    let staked = s.table.staked;
    try
    {
        await settleBluff(round.id, correct, staked);
    }
    catch (e)
    {
        const msg = e instanceof VisitError && e.code === 'INSUFFICIENT_TOKENS'
            ? 'Plus de jeton à miser : cette manche se joue pour l’honneur.'
            : 'La table n’a pas pris la mise : cette manche se joue pour l’honneur.';
        staked = false;
        casino.set((st) => ({ table: { ...st.table, staked: false, error: msg } }));
    }
    casino.set((st) => ({
        skill,
        bluff: { ...st.bluff, won: st.bluff.won + (correct ? 1 : 0), lost: st.bluff.lost + (correct ? 0 : 1) },
        table: { ...st.table, outcome: { correct, saidTrue: saysTrue } }
    }));
    if (correct) signal(round.exhibitId, 'bluff-win');
    casinoBus.emit('bluff-reveal', { truth: round.truth, correct, staked });
    const title = catalogue.byId.get(round.exhibitId)?.title ?? '';
    announce(`${correct ? 'Bien joué' : 'Perdu'} : c’était ${round.truth ? 'vrai' : 'un bluff'}. ${round.evidence} (${title})${staked ? (correct ? ' +1 jeton.' : ' −1 jeton.') : ''}`);
}
