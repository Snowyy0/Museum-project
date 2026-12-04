import type { SpinResult } from '../state/store';

export type GameCommand = 'menu' | 'list' | 'guide-toggle' | 'sound-toggle' | 'hall' | 'help';

type MuseumEvents = {
    'game:boot-progress': [progress: number];
    'game:boot-error': [error: unknown];
    'game:ready': [];
    'game:near': [id: string | null];
    'game:command': [command: GameCommand];
    'game:interact': [id: string];
    'game:spin-done': [operationId: string];
    'react:spin': [result: SpinResult];
};

const events = new EventTarget();

export const EventBus = {
    on<K extends keyof MuseumEvents> (name: K, call: (...args: MuseumEvents[K]) => void): () => void
    {
        const listener = (event: Event): void => call(...(event as CustomEvent<MuseumEvents[K]>).detail);
        events.addEventListener(name, listener);
        return () => events.removeEventListener(name, listener);
    },
    emit<K extends keyof MuseumEvents> (name: K, ...args: MuseumEvents[K]): void
    {
        events.dispatchEvent(new CustomEvent(name, { detail: args }));
    }
};
