import { catalogue } from '@musea/shared/content';
import { observe, type Signal } from '../ai/croupier.ts';
import { store } from './store';

/** Feed one behavioural signal about an exhibit to the Croupier's preference model. */
export function signal (exhibitId: string, s: Signal): void
{
    const exhibit = catalogue.byId.get(exhibitId);
    if (!exhibit) return;
    store.set((st) => ({
        prefs: observe(st.prefs, exhibit, s),
        opened: s === 'open' && !st.opened.includes(exhibitId) ? [...st.opened, exhibitId] : st.opened
    }));
}

export function forgetTastes (): void
{
    store.set({ prefs: {}, skill: {} });
}
