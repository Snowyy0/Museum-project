import { AUTO, Game, Scale } from 'phaser';
import type { WingId } from '@musea/shared';
import { MuseumScene } from './scenes/MuseumScene';
import { Boot } from './scenes/Boot';
import { Lobby } from './scenes/Lobby';
import { Wing } from './scenes/Wing';
import { Roulette } from './scenes/Roulette';

export type SceneTarget =
    | { key: 'Lobby'; from?: string }
    | { key: 'Wing'; wingId: WingId; gallery: number; focusExhibit?: string }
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
        scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
        input: { keyboard: { target: parent } },
        audio: { noAudio: true },
        banner: false,
        scene: [Boot, Lobby, Wing, Roulette]
    });
}

/** Show the current route, retaining the running room when only the plaque changes. */
export function showScene (game: Game, target: SceneTarget): void
{
    const active = game.scene.getScenes(true).find((scene) => scene instanceof MuseumScene);
    const start = (): void => {
        if (active) game.scene.stop(active.scene.key);
        game.scene.start(target.key, target);
    };
    if (!active) { start(); return; }

    if (!active.isLeaving && active.scene.key === target.key && (target.key !== 'Wing'
        || (active instanceof Wing && active.matches(target.wingId, target.gallery))))
    {
        if (target.key === 'Wing' && target.focusExhibit && active instanceof Wing) active.focusExhibit(target.focusExhibit);
        return;
    }
    active.leave(start);
}
