import { useCallback, useEffect, useRef } from 'react';
import { store, updateSettings, useStore } from '../state/store';

export function HubSound ({ active }: { active: boolean })
{
    const enabled = useStore((s) => s.settings.hubSound);
    const audio = useRef<HTMLAudioElement | null>(null);
    const played = useRef(false);

    const play = useCallback(() => {
        if (!active || location.pathname !== '/' || !store.get().settings.hubSound) return;
        if (!audio.current)
        {
            if (played.current) return;
            const clip = new Audio();
            clip.preload = 'none';
            clip.volume = 0.45;
            clip.src = '/museum/hub-opening.mp3';
            audio.current = clip;
        }
        const clip = audio.current;
        if (!clip.paused || clip.ended) return;
        void clip.play().then(() => {
            if (audio.current === clip) played.current = true;
        }).catch(() => { /* Unmuted autoplay may need a visitor gesture. */ });
    }, [active]);

    useEffect(() => {
        if (!active) { audio.current = null; return; }
        if (!enabled) return;
        const activate = (event: Event): void => { if (event.isTrusted) play(); };
        play();
        window.addEventListener('click', activate);
        window.addEventListener('keydown', activate);
        return () => {
            window.removeEventListener('click', activate);
            window.removeEventListener('keydown', activate);
            audio.current?.pause();
        };
    }, [active, enabled, play]);

    if (!active) return null;
    return (
        <button type="button" className="btn btn--small hub-sound" aria-label="Son d’accueil" aria-pressed={enabled}
            title={enabled ? 'Couper le son d’accueil' : 'Activer le son d’accueil'} onClick={() => {
                const next = !store.get().settings.hubSound;
                updateSettings({ hubSound: next });
                if (next) play();
                else audio.current?.pause();
            }}>
            <span className="hub-sound__icon" aria-hidden="true">♫</span>
            <span className="hub-sound__label" aria-hidden="true">{enabled ? 'Son' : 'Muet'}</span>
        </button>
    );
}
