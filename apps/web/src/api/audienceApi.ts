import { catalogue } from '@musea/shared/content';
import { store } from '../state/store';

export const audienceEnabled = import.meta.env.VITE_ENABLE_AUDIENCE === 'true';

export async function recordPlaqueView (exhibitId: string): Promise<void>
{
    if (import.meta.env.VITE_ENABLE_AUDIENCE !== 'true' || !store.get().audienceConsent || !catalogue.byId.has(exhibitId)) return;
    try
    {
        await fetch('/api/audience/view', {
            method: 'POST',
            credentials: 'omit',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ exhibitId })
        });
    }
    catch { /* Measurement never interrupts a visit. */ }
}
