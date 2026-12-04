import { catalogue } from '@musea/shared/content';
import { chooseClaim, chooseExhibit, makeRound, judge, BLUFF_RATE } from '../ai/bluff.ts';
import { settleBluff, newOperationId, VisitError } from '../api/visitApi';
import { EventBus } from '../game/EventBus';
import { store, announce } from './store';
import { signal } from './croupierActions';
import { requestFeedback } from '../game/feedback';

// « Vrai ou Bluff ? »: the Croupier deals a claim, the visitor calls it, the plaque settles it.
// STAND-IN: the server (R2/R6) should generate the round and keep `truth` until the answer.

export function dealBluff (): void
{
    const s = store.get();
    if (s.table.round && !s.table.outcome) { announce('Une affirmation attend déjà ta réponse.'); return; }
    const exhibit = chooseExhibit(catalogue, s.opened, s.bluff.recent, Math.random);
    const claim = chooseClaim(s.skill, Math.random);
    const round = makeRound(catalogue, exhibit, claim, Math.random() < BLUFF_RATE, s.skill, Math.random, newOperationId());
    store.set({
        table: { round, staked: s.table.staked && s.balance > 0, outcome: null, error: null },
        bluff: { ...s.bluff, recent: [...s.bluff.recent, exhibit.id].slice(-4) }
    });
    EventBus.emit('react:bluff-deal');
    announce(`Le Croupier affirme : ${round.statement} Vrai ou bluff ?`);
}

export function setStake (staked: boolean): void
{
    const s = store.get();
    if (staked && s.balance < 1) { store.set({ table: { ...s.table, error: 'Il te faut un jeton Mémoire pour miser. Tu peux jouer pour l’honneur.' } }); return; }
    store.set({ table: { ...s.table, staked, error: null } });
    if (staked) requestFeedback('chip');
}

export async function answerBluff (saysTrue: boolean): Promise<void>
{
    const s = store.get();
    const round = s.table.round;
    if (!round || s.table.outcome) { announce('Demande d’abord une nouvelle donne (touche N).'); return; }
    const { correct, skill } = judge(round, saysTrue, s.skill);
    try
    {
        await settleBluff(round.id, correct, s.table.staked);
    }
    catch (e)
    {
        const msg = e instanceof VisitError && e.code === 'INSUFFICIENT_TOKENS' ? 'Plus de jeton à miser : cette manche se joue pour l’honneur.' : 'La table n’a pas répondu. Réessaie.';
        store.set({ table: { ...store.get().table, staked: false, error: msg } });
        if (!(e instanceof VisitError)) return;
        await settleBluff(round.id, correct, false);
    }
    store.set((st) => ({ skill, table: { ...st.table, outcome: { correct, saidTrue: saysTrue } } }));
    if (correct) signal(round.exhibitId, 'bluff-win');
    EventBus.emit('react:bluff-reveal', { truth: round.truth, correct, staked: store.get().table.staked });
    const title = catalogue.byId.get(round.exhibitId)?.title ?? '';
    announce(`${correct ? 'Bien joué' : 'Perdu'} : c’était ${round.truth ? 'vrai' : 'un bluff'}. ${round.evidence} (${title})`);
}
