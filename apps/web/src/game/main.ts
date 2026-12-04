import { AUTO, Game, Scale } from 'phaser';
import type { WingId } from '@musea/shared';
import { MuseumScene } from './scenes/MuseumScene';
import { Boot } from './scenes/Boot';
import { Lobby } from './scenes/Lobby';
import { Wing } from './scenes/Wing';
import { CasinoScene } from '../casino/stage';
import { DENSITY } from './density';

export type SceneTarget =
    | { key: 'Lobby'; from?: string }
    | { key: 'Wing'; wingId: WingId; gallery: number; focusExhibit?: string }
    | { key: 'Roulette' };

/**
 * 640×360 scene units on a 1280×720 canvas (DENSITY 2), scaled to fit. Scenes zoom their camera by
 * DENSITY: the museum's 1× art looks the same and the casino's 2× art keeps its detail.
 * Phaser's own key objects listen on the game container; scene commands listen on the window.
 */
export default function StartGame (parent: HTMLElement): Game
{
    return new Game({
        type: AUTO,
        width: 640 * DENSITY,
        height: 360 * DENSITY,
        parent,
        backgroundColor: '#0b0709',
        pixelArt: true,
        roundPixels: true,
        scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
        input: { keyboard: { target: parent } },
        audio: { noAudio: true },
        banner: false,
        scene: [Boot, Lobby, Wing, CasinoScene]
    });
}

/** Show the current route, retaining the running room when only the plaque changes. */
export function showScene (game: Game, target: SceneTarget, reentered = false): void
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
        if (reentered)
        {
            if (active instanceof Lobby && target.key === 'Lobby') active.introduce(target.from);
            else if (active instanceof Wing) active.introduce();
            else if (active instanceof CasinoScene) active.introduce();
        }
        return;
    }
    active.leave(start);
}
