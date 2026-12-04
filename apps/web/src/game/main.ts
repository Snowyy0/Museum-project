import { AUTO, Game, Scale, type Scene } from 'phaser';
import { Boot } from './scenes/Boot';
import { Lobby } from './scenes/Lobby';
import { Wing } from './scenes/Wing';
import { Roulette } from './scenes/Roulette';
import { D } from './art/canvas';

export type SceneTarget =
    | { key: 'Lobby'; from?: string }
    | { key: 'Wing'; wingId: string; focusExhibit?: string }
    | { key: 'Roulette' };

/** 1280×720 canvas (640×360 scene units at 2× density). Keyboard input only when the stage has focus. */
export default function StartGame (parent: HTMLElement): Game
{
    return new Game({
        type: AUTO,
        // 2× pixel density: a 1280×720 canvas showing the 640×360 scene through a camera zoom of D.
        width: 640 * D,
        height: 360 * D,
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
