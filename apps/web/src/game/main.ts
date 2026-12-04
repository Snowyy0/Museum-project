import { AUTO, Game, Scale, type Scene } from 'phaser';
import { Boot } from './scenes/Boot';
import { Lobby } from './scenes/Lobby';
import { Wing } from './scenes/Wing';
import { Roulette } from './scenes/Roulette';

export type SceneTarget =
    | { key: 'Lobby'; from?: string }
    | { key: 'Wing'; wingId: string; focusExhibit?: string }
    | { key: 'Roulette' };

/** 640×360 pixel canvas scaled to fit. Keyboard input only when the game container has focus. */
export default function StartGame (parent: HTMLElement): Game
{
    return new Game({
        type: AUTO,
        width: 640,
        height: 360,
        parent,
        backgroundColor: '#0b0709',
        pixelArt: true,
        roundPixels: true,
        scale: { mode: Scale.NONE, autoCenter: Scale.CENTER_BOTH },
        input: { keyboard: { target: parent }, gamepad: true },
        audio: { noAudio: true },
        banner: false,
        scene: [Boot, Lobby, Wing, Roulette]
    });
}

function activeScene (game: Game): Scene | undefined
{
    return game.scene.getScenes(true).find((s) => s.scene.key !== 'Boot');
}

function sameTarget (active: Scene, target: SceneTarget): boolean
{
    if (active.scene.key !== target.key) return false;
    if (target.key === 'Wing') return (active.scene.settings.data as { wingId?: string } | undefined)?.wingId === target.wingId;
    return true;
}

/** Show the scene for the current route, with a fade, without restarting the scene already shown. */
export function showScene (game: Game, target: SceneTarget): void
{
    const active = activeScene(game);
    if (active && sameTarget(active, target))
    {
        if (target.key === 'Wing' && target.focusExhibit) (active as Wing).focusExhibit(target.focusExhibit);
        return;
    }
    const start = (): void => {
        if (active) game.scene.stop(active.scene.key);
        game.scene.start(target.key, target);
    };
    if (active && 'leave' in active && typeof (active as Lobby).leave === 'function') (active as Lobby).leave(start);
    else start();
}
