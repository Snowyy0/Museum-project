import { Scene, type GameObjects, type Tweens, type Types } from 'phaser';
import { EventBus, type GameCommand } from '../EventBus';
import { store, type State } from '../../state/store';

const GAME_COMMANDS = new Map<string, GameCommand>([
    ['escape', 'menu'], ['p', 'menu'], ['l', 'list'], ['g', 'guide-toggle'],
    ['m', 'sound-toggle'], ['h', 'hall'], ['k', 'help'], ['?', 'help']
]);
const INTERACT_KEYS = ['e', 'enter', ' '];

export abstract class MuseumScene extends Scene
{
    protected reduced = false;
    protected leaving = false;
    private lastFlash = -Infinity;
    private onLeave: (() => void) | null = null;
    private ambient: Tweens.Tween[] = [];
    private emitters: GameObjects.Particles.ParticleEmitter[] = [];

    protected setupScene (): void
    {
        this.leaving = false;
        this.onLeave = null;
        this.ambient = [];
        this.emitters = [];
        this.reduced = store.get().settings.reducedEffects;
        const keyboard = this.input.keyboard;
        keyboard?.on('keydown', this.onKey, this);
        const unsubscribe = store.subscribe(() => this.onStore(store.get()));
        this.events.once('shutdown', () => {
            keyboard?.off('keydown', this.onKey, this);
            unsubscribe();
        });
        this.cameras.main.fadeIn(this.reduced ? 0 : 280, 11, 7, 9);
    }

    private onKey (event: KeyboardEvent): void
    {
        if (this.leaving || event.altKey || event.ctrlKey || event.metaKey
            || document.activeElement !== this.game.canvas.parentElement) return;
        const key = event.key.toLowerCase();
        const command = GAME_COMMANDS.get(key);
        if (command || INTERACT_KEYS.includes(key) || key.startsWith('arrow')) event.preventDefault();
        if (event.repeat) return;
        if (command) EventBus.emit('game:command', command);
        else if (INTERACT_KEYS.includes(key)) this.interact();
        else this.onOtherKey(event);
    }

    protected onOtherKey (_event: KeyboardEvent): void { /* optional */ }
    protected abstract interact (): void;

    protected addAmbient (config: Types.Tweens.TweenBuilderConfig): Tweens.Tween
    {
        const tween = this.tweens.add(config);
        this.ambient.push(tween);
        if (this.reduced) { tween.seek(0); tween.pause(); }
        return tween;
    }

    protected addEmitter (emitter: GameObjects.Particles.ParticleEmitter): GameObjects.Particles.ParticleEmitter
    {
        this.emitters.push(emitter);
        if (this.reduced) emitter.stop();
        return emitter;
    }

    protected onStore (state: State): void
    {
        if (state.settings.reducedFlashes || state.settings.reducedEffects) this.cameras.main.flashEffect.reset();
        if (state.settings.shakeStrength === 0 || state.settings.reducedEffects) this.cameras.main.shakeEffect.reset();
        if (this.reduced === state.settings.reducedEffects) return;
        this.reduced = state.settings.reducedEffects;
        for (const tween of this.ambient)
        {
            if (this.reduced) { tween.seek(0); tween.pause(); }
            else tween.resume();
        }
        for (const emitter of this.emitters)
        {
            if (this.reduced) { emitter.stop(); emitter.killAll(); }
            else emitter.start();
        }
    }

    protected rewardFeedback (duration: number, red: number, green: number, blue: number): void
    {
        if (this.reduced) return;
        const { reducedFlashes, shakeStrength } = store.get().settings;
        const now = performance.now();
        if (!reducedFlashes && now - this.lastFlash >= 350)
        {
            this.lastFlash = now;
            this.cameras.main.flashEffect.alpha = 0.15;
            this.cameras.main.flash(duration, red, green, blue);
        }
        if (shakeStrength) this.cameras.main.shake(duration, 0.002 * shakeStrength / 100);
    }

    get isLeaving (): boolean { return this.leaving; }

    leave (then: () => void): void
    {
        this.onLeave = then;
        if (this.leaving) return;
        this.leaving = true;
        if (this.reduced) { then(); return; }
        this.cameras.main.once('camerafadeoutcomplete', () => this.onLeave?.());
        this.cameras.main.fadeOut(220, 11, 7, 9);
    }
}
