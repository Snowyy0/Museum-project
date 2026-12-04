import { EventBus } from './game/EventBus';
import { gameHasFocus } from './game/virtualInput';

/*
 * Gamepad navigation for the HTML screens (pause, plaques, dialogs, panels), so every screen can be
 * used with only a gamepad. While the stage has focus and no dialog is open, Phaser reads the pad.
 *   D-pad / left stick: move focus (left/right also change a select's value)
 *   A: activate · B: back (close the top dialog) · Start: pause, or back to the scene
 */

const FOCUSABLE = 'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex="0"]';
const REPEAT_FIRST = 320;
const REPEAT_NEXT = 120;

function scope (): ParentNode
{
    const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    return open[open.length - 1] ?? document;
}

function visible (el: HTMLElement): boolean
{
    return el.offsetParent !== null || el.getClientRects().length > 0;
}

function move (dir: 1 | -1): void
{
    const items = [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
    if (items.length === 0) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = i < 0 ? items[0] : items[(i + dir + items.length) % items.length];
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
}

function changeSelect (el: HTMLSelectElement | HTMLInputElement, dir: 1 | -1): boolean
{
    if (el instanceof HTMLSelectElement)
    {
        const i = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + dir));
        if (i === el.selectedIndex) return true;
        el.selectedIndex = i;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }
    if (el.type === 'range')
    {
        el.stepUp(dir);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }
    return false;
}

function back (): void
{
    const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    const top = open[open.length - 1];
    if (top) { top.dispatchEvent(new Event('cancel', { cancelable: true })); return; }
    document.getElementById('game-container')?.focus();
}

export function installGamepadNavigation (): void
{
    let raf = 0;
    const held = new Map<string, number>();
    const pressed = (key: string, down: boolean, now: number, repeat = false): boolean => {
        if (!down) { held.delete(key); return false; }
        const next = held.get(key);
        if (next === undefined) { held.set(key, now + (repeat ? REPEAT_FIRST : Infinity)); return true; }
        if (repeat && now >= next) { held.set(key, now + REPEAT_NEXT); return true; }
        return false;
    };
    const loop = (now: number): void => {
        raf = requestAnimationFrame(loop);
        const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p);
        if (!pad) return;
        const b = (i: number): boolean => !!pad.buttons[i]?.pressed;
        const ax = pad.axes[0] ?? 0;
        const ay = pad.axes[1] ?? 0;
        const up = b(12) || ay < -0.6;
        const down = b(13) || ay > 0.6;
        const left = b(14) || ax < -0.6;
        const right = b(15) || ax > 0.6;
        if (gameHasFocus())
        {
            // Phaser owns the pad in the scene. Buttons already down stay "held", so a press that
            // opens a screen (Start → pause) is not seen again as a new press by that screen.
            held.clear();
            [['up', up], ['down', down], ['left', left], ['right', right], ['a', b(0)], ['b', b(1)], ['start', b(9)]]
                .forEach(([k, on]) => { if (on) held.set(k as string, Infinity); });
            return;
        }
        const el = document.activeElement as HTMLElement | null;
        const field = el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'range') ? el : null;
        if (pressed('up', up, now, true)) move(-1);
        if (pressed('down', down, now, true)) move(1);
        if (pressed('left', left, now, true)) { if (!(field && changeSelect(field, -1))) move(-1); }
        if (pressed('right', right, now, true)) { if (!(field && changeSelect(field, 1))) move(1); }
        if (pressed('a', b(0), now) && el && el !== document.body) el.click();
        if (pressed('b', b(1), now)) back();
        if (pressed('start', b(9), now))
        {
            if (document.querySelector('dialog[open]')) back();
            else EventBus.emit('game:command', 'menu');
        }
    };
    window.addEventListener('gamepadconnected', () => { if (!raf) raf = requestAnimationFrame(loop); });
    window.addEventListener('gamepaddisconnected', () => {
        if ([...(navigator.getGamepads?.() ?? [])].some((p) => p)) return;
        cancelAnimationFrame(raf);
        raf = 0;
    });
}
