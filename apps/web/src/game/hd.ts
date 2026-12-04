import type { Scene } from 'phaser';
import { D } from './art/canvas';

/**
 * 2× pixel density: textures hold D device pixels per scene unit (art/canvas.ts sets the source
 * resolution and unit-sized frame trims), and every scene shows its 640×360 units through a camera
 * zoom of D on the 1280×720 canvas, so one texture pixel lands on one canvas pixel.
 */
export function setupCamera (scene: Scene): void
{
    scene.cameras.main.setZoom(D).centerOn(320, 180);
}
