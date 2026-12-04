import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import { announce } from './state/store';

// Casino easter eggs. Neither grants tokens: rewards stay tied to restoring memories.
//  · Konami code (↑ ↑ ↓ ↓ ← → ← → B A): a shower of chocolate coins.
//  · 7 7 7: the museum has no slot machine, and says so.

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

export function useEasterEggs (): string | null
{
    const [message, setMessage] = useState<string | null>(null);
    useEffect(() => {
        let keys: string[] = [];
        let timer = 0;
        const show = (text: string): void => {
            setMessage(text);
            announce(text);
            EventBus.emit('react:coin-rain');
            window.clearTimeout(timer);
            timer = window.setTimeout(() => setMessage(null), 3200);
        };
        const onKey = (e: KeyboardEvent): void => {
            if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
            keys = [...keys, e.key.toLowerCase()].slice(-10);
            if (KONAMI.every((k, i) => keys[i] === k)) { keys = []; show('Code secret : pluie de jetons… en chocolat. Ils ne valent rien, comme tous les jetons du musée !'); }
            else if (keys.slice(-3).join('') === '777') { keys = []; show('777 ! Pas de machine à sous ici : au musée, la mémoire ne se joue pas, elle se restaure.'); }
        };
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); window.clearTimeout(timer); };
    }, []);
    return message;
}
