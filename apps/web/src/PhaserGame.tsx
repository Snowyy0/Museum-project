import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Game } from 'phaser';
import { openCoffeeLoader } from 'litha-coffee-loader';
import StartGame, { showScene, type SceneTarget } from './game/main';
import { EventBus } from './game/EventBus';
import { store } from './state/store';

interface Props {
    target: SceneTarget | null;
    visible: boolean;
    description: string;
}

/** Mounts the Phaser game. The Litha coffee loader shows the real texture-generation progress. */
export function PhaserGame ({ target, visible, description }: Props)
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
        const onReady = (): void => { setReady(true); void loader.complete(); };
        EventBus.on('game:boot-progress', onProgress);
        EventBus.on('game:ready', onReady);
        game.current = StartGame(container.current!);
        // Dev-only handle for browser tests; stripped from production builds.
        if (import.meta.env.DEV) (window as unknown as { __museaGame?: Game }).__museaGame = game.current;
        return () => {
            EventBus.off('game:boot-progress', onProgress);
            EventBus.off('game:ready', onReady);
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
        if (visible) g.resume();
        else g.pause();
    }, [visible, ready]);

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
