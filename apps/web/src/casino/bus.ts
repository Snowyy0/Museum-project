import type { SpinResult } from './state';
import type { PresetId } from '../comfort';
import type { FeedbackEvent } from './feedbackEvents';

// Events between the casino's HTML table and its Phaser scene. Same shape as the museum EventBus,
// kept inside the module so the rest of the app never sees roulette events.

type CasinoEvents = {
    /** The visit API answered: animate the ball to this number, then reveal the card. */
    'spin': [result: SpinResult];
    /** The scene finished showing a spin (the HTML table then shows the result). */
    'spin-done': [operationId: string];
    'bluff-deal': [];
    'bluff-reveal': [outcome: { truth: boolean; correct: boolean; staked: boolean }];
    'feedback': [event: FeedbackEvent];
    /** Roue du Confort: turn the scene's wheel to this rotation, then answer comfort-done. */
    'comfort-spin': [spin: { rotation: number; probabilities: Record<PresetId, number>; landed: PresetId; duration: number }];
    'comfort-done': [];
};

const events = new EventTarget();
const counts = new Map<string, number>();

export const casinoBus = {
    on<K extends keyof CasinoEvents> (name: K, call: (...args: CasinoEvents[K]) => void): () => void
    {
        const listener = (event: Event): void => call(...(event as CustomEvent<CasinoEvents[K]>).detail);
        events.addEventListener(name, listener);
        counts.set(name, (counts.get(name) ?? 0) + 1);
        let active = true;
        return () => {
            if (!active) return;
            active = false;
            events.removeEventListener(name, listener);
            counts.set(name, (counts.get(name) ?? 1) - 1);
        };
    },
    emit<K extends keyof CasinoEvents> (name: K, ...args: CasinoEvents[K]): void
    {
        events.dispatchEvent(new CustomEvent(name, { detail: args }));
    },
    /** True while the casino scene is on screen and listening. */
    listening (name: keyof CasinoEvents): boolean
    {
        return (counts.get(name) ?? 0) > 0;
    }
};
