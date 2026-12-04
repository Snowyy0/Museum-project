import { useEffect, useRef, useState } from 'react';
import type { Game } from 'phaser';
import { openCoffeeLoader } from 'litha-coffee-loader';
import StartGame, { showScene, type SceneTarget } from './game/main';
import { EventBus } from './game/EventBus';
import { store } from './state/store';
import { StageFallback } from './game/StageBoundary';

interface Props {
    target: SceneTarget | null;
    description: string;
}

export default function PhaserGame ({ target, description }: Props)
{
    const container = useRef<HTMLDivElement>(null);
    const game = useRef<Game | null>(null);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const visible = target !== null;
    const visibleRef = useRef(visible);

    useEffect(() => { visibleRef.current = visible; }, [visible]);

    useEffect(() => {
        const parent = container.current;
        if (!parent) return;
        let loader: ReturnType<typeof openCoffeeLoader> | undefined;
        const stop = (): void => {
            store.set({ sceneReady: false });
            loader?.close();
            game.current?.destroy(true);
            game.current = null;
            if (import.meta.env.DEV) delete (window as Window & { __museaGame?: Game }).__museaGame;
        };
        const fail = (): void => {
            window.clearTimeout(timeout);
            stop();
            setFailed(true);
        };
        const timeout = window.setTimeout(fail, 10000);
        const offProgress = EventBus.on('game:boot-progress', (progress) => {
            if (!visibleRef.current) loader?.close();
            loader?.setProgress(progress);
        });
        const offReady = EventBus.on('game:ready', () => {
            window.clearTimeout(timeout);
            store.set({ sceneReady: true });
            setReady(true);
            if (visibleRef.current) void loader?.complete();
            else loader?.close();
        });
        const offError = EventBus.on('game:boot-error', fail);
        // StrictMode can dispose the initial setup before Phaser even starts.
        const start = window.setTimeout(() => {
            try
            {
                if (visibleRef.current) loader = openCoffeeLoader({
                    title: 'Ouverture du musée…',
                    message: 'Faites couler le café, pas les performances ! Les salles se préparent.',
                    readyMessage: 'Votre café est prêt, le musée aussi.',
                    closeLabel: 'Entrer dans le musée',
                    autoCloseMs: 1400,
                    minFillMs: 900,
                    reducedMotion: store.get().settings.reducedEffects
                });
                game.current = StartGame(parent);
                if (import.meta.env.DEV) (window as Window & { __museaGame?: Game }).__museaGame = game.current;
            }
            catch { fail(); }
        }, 0);
        return () => {
            window.clearTimeout(start);
            window.clearTimeout(timeout);
            offProgress();
            offReady();
            offError();
            stop();
        };
    }, []);

    useEffect(() => {
        const g = game.current;
        if (!g || !ready || failed) return;
        if (target)
        {
            g.resume();
            g.scale.refresh();
            showScene(g, target);
        }
        else g.pause();
    }, [target, ready, failed]);

    if (failed) return <StageFallback />;
    return (
        <>
            <div
                id="game-container"
                ref={container}
                tabIndex={ready ? 0 : -1}
                role="application"
                aria-roledescription="scène du musée"
                aria-label={description}
                aria-describedby="keys-summary"
            />
            <p className="stage__focus-hint" aria-hidden="true">
                {target?.key === 'Roulette'
                    ? <><span><kbd>Espace</kbd> Lancer la bille</span><span><kbd>N</kbd> Vrai ou Bluff</span></>
                    : <><span><kbd>↑ ↓ ← →</kbd> Marcher</span><span><kbd>E</kbd> Interagir</span></>}
                <span><kbd>Tab</kbd> Quitter la scène</span>
            </p>
        </>
    );
}
