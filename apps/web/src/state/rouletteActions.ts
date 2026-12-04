import { store, announce } from './store';
import type { Bet, InsideKind } from '../ai/roulette.ts';
import { requestFeedback } from '../game/feedback';

// Chips on the French layout. Placing a chip takes it from the balance, as at a real table; clearing
// the layout gives the chips back. Bets « en prison » stay until the next spin decides them.

function setMessage (message: string | null): void
{
    store.set((s) => ({ roulette: { ...s.roulette, message } }));
}

export function placeBet (bet: Omit<Bet, 'stake'> | null, chip: number = store.get().roulette.chip): boolean
{
    const s = store.get();
    if (!bet) { setMessage('Cette mise n’existe pas à cet endroit du tapis.'); return false; }
    if (s.roulette.phase === 'rien') { setMessage('Rien ne va plus : attends le prochain « Faites vos jeux ».'); return false; }
    if (s.balance < chip) { setMessage(`Il te faut ${chip} jeton${chip > 1 ? 's' : ''} pour cette mise. Restaure un souvenir pour en gagner.`); return false; }
    if (s.roulette.bets.some((b) => b.key === bet.key && b.prison)) { setMessage('Cette chance simple est en prison jusqu’au prochain lancer.'); return false; }
    const existing = s.roulette.bets.find((b) => b.key === bet.key);
    const bets = existing
        ? s.roulette.bets.map((b) => (b.key === bet.key ? { ...b, stake: b.stake + chip } : b))
        : [...s.roulette.bets, { ...bet, stake: chip }];
    store.set({ balance: s.balance - chip, roulette: { ...s.roulette, bets, message: null } });
    requestFeedback('chip');
    announce(`${bet.label} : ${(existing?.stake ?? 0) + chip} jeton${(existing?.stake ?? 0) + chip > 1 ? 's' : ''}.`);
    return true;
}

export function removeBet (key: string): void
{
    const s = store.get();
    const bet = s.roulette.bets.find((b) => b.key === key);
    if (!bet || bet.prison || s.roulette.phase === 'rien') return;
    store.set({ balance: s.balance + bet.stake, roulette: { ...s.roulette, bets: s.roulette.bets.filter((b) => b.key !== key), message: null } });
    announce(`${bet.label} retirée.`);
}

export function clearBets (): void
{
    const s = store.get();
    if (s.roulette.phase === 'rien') return;
    const back = s.roulette.bets.filter((b) => !b.prison).reduce((a, b) => a + b.stake, 0);
    if (back === 0) return;
    store.set({ balance: s.balance + back, roulette: { ...s.roulette, bets: s.roulette.bets.filter((b) => b.prison), message: null } });
    announce(`Mises retirées : ${back} jeton${back > 1 ? 's' : ''} rendus.`);
}

/** « Même mise » : put the last spin's chips back on the layout. */
export function rebet (): void
{
    const s = store.get();
    const total = s.roulette.lastBets.reduce((a, b) => a + b.stake, 0);
    if (total === 0) return;
    if (s.balance < total) { setMessage(`Il faut ${total} jetons pour rejouer les mêmes mises.`); return; }
    for (const b of s.roulette.lastBets) placeBet({ key: b.key, kind: b.kind, numbers: b.numbers, label: b.label }, b.stake);
}

export function setChip (chip: 1 | 5 | 10): void
{
    store.set((s) => ({ roulette: { ...s.roulette, chip } }));
}

export function setKind (kind: InsideKind): void
{
    store.set((s) => ({ roulette: { ...s.roulette, kind } }));
}

export function setPhase (phase: 'jeux' | 'rien'): void
{
    store.set((s) => ({ roulette: { ...s.roulette, phase } }));
}
