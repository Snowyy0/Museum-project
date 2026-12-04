import { expect, it, vi } from 'vitest';
import { recordPlaqueView } from '../apps/web/src/api/audienceApi';
import { store } from '../apps/web/src/state/store';

it('makes a cookie-free request only for an opted-in public plaque', async () => {
    vi.stubEnv('VITE_ENABLE_AUDIENCE', 'true');
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const id = 'banc-des-graines';
    await recordPlaqueView(id);
    expect(fetch).not.toHaveBeenCalled();
    store.set({ audienceConsent: true });
    await recordPlaqueView('unknown');
    await recordPlaqueView(id);
    store.set({ audienceConsent: false });
    await recordPlaqueView(id);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/api/audience/view', expect.objectContaining({
        method: 'POST', credentials: 'omit', body: JSON.stringify({ exhibitId: id })
    }));
});
