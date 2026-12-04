import { Scene, type GameObjects, type Tweens, type Types } from 'phaser';
import { EventBus, type GameCommand } from '../EventBus';
import { store, type State } from '../../state/store';
import { DENSITY } from '../density';

const GAME_COMMANDS = new Map<string, GameCommand>([
    ['escape', 'menu'], ['p', 'menu'], ['l', 'list'], ['g', 'guide-toggle'],
    ['m', 'sound-toggle'], ['h', 'hall'], ['k', 'help'], ['?', 'help']
]);
const INTERACT_KEYS = ['e', 'enter', ' '];
/** Keys that scroll the page by default: while the scene owns the keyboard they never do. */
const SCROLL_KEYS = [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'pageup', 'pagedown', 'home', 'end'];
const TEXT_ENTRY = 'input, select, textarea';
const CONTROL = 'a[href], button, summary, [role="button"], [role="switch"], [role="link"], [role="tab"], [tabindex]:not([tabindex="-1"])';

/** True while a dialog or the coffee loader has the keyboard. */
function overlayOpen (): boolean
{
    return document.querySelector('dialog[open], litha-coffee-loader') !== null;
}

export abstract class MuseumScene extends Scene
{
    protected reduced = false;
    protected leaving = false;
    /** Scenes whose keys are all single letters (the casino) also accept them while a page button has focus. */
    protected keysFromControls = false;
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
        // 2× stage: 640×360 scene units on a 1280×720 canvas.
        this.cameras.main.setZoom(DENSITY).centerOn(320, 180);
        // Listen on the window, not only on the focused stage: with the focus on the page body the
        // scene's keys still work and Space or the arrows no longer scroll the page.
        window.addEventListener('keydown', this.onKey);
        const unsubscribe = store.subscribe(() => this.onStore(store.get()));
        this.events.once('shutdown', () => {
            window.removeEventListener('keydown', this.onKey);
            unsubscribe();
        });
        // Arriving with nothing focused: give the stage the keyboard, without moving the page.
        const stage = this.game.canvas.parentElement;
        const active = document.activeElement;
        if (stage && stage.tabIndex >= 0 && (!active || active === document.body || active === document.documentElement) && !overlayOpen())
            stage.focus({ preventScroll: true });
        this.cameras.main.fadeIn(this.reduced ? 0 : 280, 11, 7, 9);
    }

    /**
     * Who gets a key: the scene, while the stage, the page body or any non-control element has the
     * focus. Text fields and open dialogs keep their keys. On a link, Space only scrolls the page, so
     * the scene takes it; buttons keep Space and Enter. Scenes with `keysFromControls` also take
     * single-letter keys from page buttons, so their shortcuts work from the HTML table too.
     */
    private onKey = (event: KeyboardEvent): void => {
        if (event.defaultPrevented || this.leaving || event.altKey || event.ctrlKey || event.metaKey || overlayOpen()) return;
        const stage = this.game.canvas?.parentElement;
        const active = document.activeElement as HTMLElement | null;
        if (active && (active.matches(TEXT_ENTRY) || active.isContentEditable)) return;
        const key = event.key.toLowerCase();
        const onStage = !active || active === stage || active === document.body || active === document.documentElement;
        const onControl = !onStage && active !== null && active.matches(CONTROL);
        if (onControl)
        {
            const letter = key.length === 1 && key !== ' ';
            const spaceOnLink = key === ' ' && active.matches('a[href]');
            if (!(letter && this.keysFromControls) && !spaceOnLink) return;
        }
        const command = this.commandFor(key);
        const handled = command !== undefined || INTERACT_KEYS.includes(key) || this.handlesKey(key);
        if (handled || (!onControl && SCROLL_KEYS.includes(key))) event.preventDefault();
        // Arrow keys with the focus on the page body: hand the keyboard to the stage for walking.
        if (!onControl && active !== stage && key.startsWith('arrow') && stage && stage.tabIndex >= 0) stage.focus({ preventScroll: true });
        if (event.repeat) return;
        if (command) EventBus.emit('game:command', command);
        else if (INTERACT_KEYS.includes(key)) this.interact();
        else this.onOtherKey(event);
    };

    protected commandFor (key: string): GameCommand | undefined
    {
        return GAME_COMMANDS.get(key);
    }

    /** Extra keys a scene handles in `onOtherKey` (their default action is prevented). */
    protected handlesKey (_key: string): boolean { return false; }

    protected onOtherKey (_event: KeyboardEvent): void { /* optional */ }
    protected abstract interact (): void;

    protected addAmbient (config: Types.Tweens.TweenBuilderConfig): Tweens.Tween
    {
        const tween = this.tweens.add({ ...config, paused: this.reduced });
        this.ambient.push(tween);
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
            if (this.reduced) tween.pause();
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
