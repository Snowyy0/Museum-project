import { comfort, weights, probabilities, drawPreset, landingRotation, slices, applyPreset, PRESETS, type PresetId } from '../comfort';
import { store, announce } from '../state/store';
import { casinoBus } from './bus';
import { requestFeedback } from './feedbackEvents';

// The Roue du Confort's spin. Free: accessibility is never paid for with tokens.

export const COMFORT_SPIN_MS = 2600;

/** Chance of each profile on the next spin, from the in-browser signals. */
export function comfortProbabilities (): Record<PresetId, number>
{
    const c = comfort.get();
    return probabilities(weights(c.signals, c.active));
}

function random (): number
{
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
}

export async function spinComfort (): Promise<void>
{
    const c = comfort.get();
    if (c.wheel.spinning) return;
    const p = comfortProbabilities();
    const { id } = drawPreset(p);
    // Land well inside the drawn slice, never on a border.
    const slice = slices(p).find((s) => s.id === id)!;
    const at = slice.start + (slice.end - slice.start) * (0.2 + 0.6 * random());
    const reduced = store.get().settings.reducedEffects;
    const duration = reduced ? 0 : COMFORT_SPIN_MS;
    const rotation = landingRotation(c.wheel.rotation, at, reduced ? 0 : 4);
    comfort.set({ wheel: { rotation, spinning: true, frozen: p, landed: null } });
    announce('La Roue du Confort tourne…');
    requestFeedback('card_dealt');
    const waits: Array<Promise<void>> = [new Promise((r) => setTimeout(r, duration))];
    if (casinoBus.listening('comfort-spin'))
    {
        waits.push(new Promise<void>((resolve) => {
            const timer = setTimeout(done, duration + 4000);
            const off = casinoBus.on('comfort-done', done);
            function done (): void { clearTimeout(timer); off(); resolve(); }
            casinoBus.emit('comfort-spin', { rotation, probabilities: p, landed: id, duration });
        }));
    }
    await Promise.all(waits);
    comfort.set((s) => ({ wheel: { ...s.wheel, spinning: false, landed: id } }));
    requestFeedback('card_revealed');
    applyPreset(id, 'roue');
    announce(`La Roue du Confort s’arrête sur « ${PRESETS[id].label} ». ${PRESETS[id].description} Le profil est actif dans tout le musée.`);
}
