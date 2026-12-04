import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Game } from 'phaser';
import { openCoffeeLoader } from 'litha-coffee-loader';
import StartGame, { showScene, type SceneTarget } from './game/main';
import { EventBus } from './game/EventBus';
import { store } from './state/store';

interface Props {
    target: SceneTarget | null;
    visible: boolean;
    /** The pause screen is open: the active scene stops updating while its HTML panel stays responsive. */
    paused: boolean;
    description: string;
}

/** Mounts the Phaser game. The Litha coffee loader shows the real texture-generation progress. */
export function PhaserGame ({ target, visible, paused, description }: Props)
{
    const container = useRef<HTMLDivElement>(null);
    const game = useRef<Game | null>(null);
    const [ready, setReady] = useState(false);

    useLayoutEffect(() => {
        const loader = openCoffeeLoader({
            title: 'Ouverture du musée…',
            message: 'Faites couler le café, pas les performances ! Les salles se préparent.',
            readyMessage: 'Votre café est prêt, le musée aussi.',
            closeLabel: 'Entrer dans le musée',
            autoCloseMs: 1400,
            minFillMs: 900,
            reducedMotion: store.get().settings.reducedEffects
        });
        const onProgress = (p: number): void => loader.setProgress(p);
        // Opening the game focuses it, so keys and gamepad work at once (unless a plaque dialog took focus).
        const onReady = (): void => { setReady(true); void loader.complete().then(() => { if (!document.querySelector('dialog[open]')) container.current?.focus(); }); };
        EventBus.on('game:boot-progress', onProgress);
        EventBus.on('game:ready', onReady);
        game.current = StartGame(container.current!);
        // One scaling policy: the 1280×720 canvas (2× density) scales to fit the stage, snapped to
        // whole canvas pixels from 1× up (pixel art at a fractional scale shimmers). Below 1× the
        // scale stays fractional; at 2× density each scene pixel still spans about two screen pixels.
        const fit = (): void => {
            const el = container.current;
            const g = game.current;
            if (!el || !g) return;
            const z = Math.min(el.clientWidth / 1280, el.clientHeight / 720);
            if (z > 0) g.scale.setZoom(z >= 1 ? Math.floor(z) : z);
        };
        const observer = new ResizeObserver(fit);
        observer.observe(container.current!);
        fit();
        // Dev-only handle for browser tests; stripped from production builds.
        if (import.meta.env.DEV) (window as unknown as { __museaGame?: Game }).__museaGame = game.current;
        return () => {
            EventBus.off('game:boot-progress', onProgress);
            EventBus.off('game:ready', onReady);
            observer.disconnect();
            loader.close();
            game.current?.destroy(true);
            game.current = null;
            setReady(false);
        };
    }, []);

    const key = target ? JSON.stringify(target) : '';
    useEffect(() => {
        if (ready && target && game.current) showScene(game.current, target);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, key]);

    useEffect(() => {
        const g = game.current;
        if (!g || !ready) return;
        if (visible && !paused) g.resume();
        else g.pause();
    }, [visible, paused, ready]);

    return (
        <div
            id="game-container"
            ref={container}
            tabIndex={0}
            role="application"
            aria-roledescription="scène du musée"
            aria-label={description}
            aria-describedby="keys-summary"
        />
    );
}
