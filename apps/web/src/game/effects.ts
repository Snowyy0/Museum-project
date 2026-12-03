import { BlendModes, type Scene } from 'phaser';
import { sfx } from '../sfx';

/** Jackpot coin shower. Under reduced effects only the sound plays (if sound is on). */
export function coinRain (scene: Scene, reduced: boolean, count = 50): void
{
    sfx.jackpot();
    if (reduced) return;
    const emitter = scene.add.particles(0, -10, 'token', {
        x: { min: 0, max: 640 }, speedY: { min: 90, max: 180 }, speedX: { min: -20, max: 20 }, gravityY: 160,
        rotate: { min: -40, max: 40 }, lifespan: 2600, scale: { min: 0.8, max: 1.2 }, emitting: false
    }).setDepth(20000);
    emitter.explode(count);
    const glow = scene.add.image(320, 180, 'glow').setScale(8).setTint(0xffd38a).setAlpha(0.35).setBlendMode(BlendModes.ADD).setDepth(19999);
    scene.tweens.add({ targets: glow, alpha: 0, duration: 1400, onComplete: () => glow.destroy() });
    scene.time.delayedCall(3000, () => emitter.destroy());
}
