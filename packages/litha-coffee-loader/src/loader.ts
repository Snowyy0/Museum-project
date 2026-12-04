import { BEVERAGES, cupIcon, cupThumb, emblem, isBeverage, machineSvg, museaSvg, stageFor, type Beverage } from './animation.js';
import { CoffeeSound } from './sound.js';
import { STYLES } from './styles.js';

export type LithaTheme = 'litha' | 'nuit';

/** Colour overrides. Any CSS colour works. */
export interface LithaColors {
    /** Machine body, header badge and progress card. Default dark forest green. */
    primary?: string;
    /** Panel background. Default warm cream. */
    secondary?: string;
    /** Frame and highlights. Default subtle gold. */
    accent?: string;
    /** The coffee itself. */
    coffee?: string;
    /** Main text colour on the panel. */
    text?: string;
}

/** Every visible string. Defaults are French. */
export interface LithaMessages {
    /** Bubble heading while the coffee pours. */
    greeting: string;
    /** Bubble text while the coffee pours. */
    intro: string;
    /** Status line under the bar, before 75 %. */
    brewing: string;
    /** Status line from 75 %. */
    almost: string;
    /** Bubble heading and status once ready. */
    ready: string;
    /** Bubble text once ready. Empty hides it. */
    readyDetail: string;
    /** Footer heading. */
    thanksTitle: string;
    /** Footer line. */
    thanksText: string;
    /** Button shown once the coffee is ready. */
    closeLabel: string;
    /** Accessible name of the × button. */
    closeAria: string;
    /** Accessible name of the progress bar. */
    progressLabel: string;
    /** Announced instead of a percentage when progress is unknown. */
    indeterminateText: string;
    /** Bubble heading while the drink menu waits for a choice. */
    menuTitle: string;
    /** Bubble text while the drink menu waits for a choice. */
    menuHint: string;
    /** Status line while the drink menu waits for a choice. */
    choose: string;
    /** Bubble heading once a drink picked from the menu is ready. `{drink}` is its name. */
    readyNamed: string;
}

export interface LithaLoaderOptions {
    /** Colour preset. `litha` (cream panel) or `nuit` (dark panel). */
    theme?: LithaTheme;
    colors?: LithaColors;
    beverage?: Beverage;
    /** Optional context line under the badge, e.g. « Ouverture du musée… ». */
    title?: string;
    /** Overrides the status line under the bar until the coffee is ready. Same as setMessage(). */
    message?: string;
    messages?: Partial<LithaMessages>;
    /** Brand on the badge and the machine plate. */
    brand?: string;
    /** Second line of the badge. */
    tagline?: string;
    showMusea?: boolean;
    showMachine?: boolean;
    /**
     * Show a drink menu in the popup. Brewing waits for the visitor's choice, announced by the
     * `select` event. `true` offers every drink; an array offers those drinks in that order.
     */
    menu?: boolean | Beverage[];
    /** 1 is normal. 2 animates twice as fast, 0.5 half as fast. Clamped to 0.25 – 4. */
    animationSpeed?: number;
    /** Short synthesised sounds on start and when ready. Off by default. */
    sound?: boolean;
    /** Progress is unknown: brew continuously and show no percentage. setProgress() switches to determinate. */
    indeterminate?: boolean;
    /** The visitor may close the popup before the coffee is ready. Default true. */
    dismissible?: boolean;
    /** Close by itself this many ms after the coffee is ready. Default: wait for the visitor. */
    autoCloseMs?: number | null;
    /** `auto` follows prefers-reduced-motion. */
    reducedMotion?: boolean | 'auto';
    /** Render inline inside this element instead of as a modal over the page. */
    container?: HTMLElement | null;
}

export type LithaState = 'idle' | 'loading' | 'ready' | 'destroyed';

export interface LithaCloseDetail {
    /** True if the coffee was ready when the popup closed. */
    completed: boolean;
    /** `visitor` (× button, Escape, close button), `auto` (autoCloseMs) or `api` (stop()/destroy()). */
    reason: 'visitor' | 'auto' | 'api';
}

const MESSAGES: LithaMessages = {
    greeting: 'Une petite pause café ?',
    intro: 'Pendant que vos souvenirs se restaurent…',
    brewing: 'Préparation de votre café…',
    almost: 'Votre café est presque prêt !',
    ready: 'Votre café est prêt !',
    readyDetail: 'Le musée vous attend.',
    thanksTitle: 'Merci Litha !',
    thanksText: 'Bonne visite au musée !',
    closeLabel: 'Déguster',
    closeAria: 'Fermer la pause café',
    progressLabel: 'Préparation du café',
    indeterminateText: 'Chargement en cours',
    menuTitle: 'Que désirez-vous ?',
    menuHint: 'Choisissez votre boisson, la machine Litha s’occupe du reste.',
    choose: 'Choisissez votre boisson…',
    readyNamed: 'Votre {drink} est prêt !'
};

type Resolved = Required<Omit<LithaLoaderOptions, 'colors' | 'messages' | 'message' | 'title' | 'container'>> & {
    colors: LithaColors;
    messages: LithaMessages;
    message: string | null;
    title: string;
    container: HTMLElement | null;
};

const DEFAULTS: Omit<Resolved, 'messages'> = {
    theme: 'litha',
    colors: {},
    beverage: 'espresso',
    title: '',
    message: null,
    brand: 'LITHA',
    tagline: 'Espresso',
    showMusea: true,
    showMachine: true,
    menu: false,
    animationSpeed: 1,
    sound: false,
    indeterminate: false,
    dismissible: true,
    autoCloseMs: null,
    reducedMotion: 'auto',
    container: null
};

/** Fixed level shown while brewing with unknown progress: enough to see coffee, never a fake percentage. */
const BREWING_FILL = 0.16;
/** Default brew() duration per drink, in ms at speed 1. */
const BREW_MS: Record<Beverage, number> = { ristretto: 2600, espresso: 3200, long: 4600, creme: 4200, cappuccino: 4600, latte: 5200 };
/** Fill transition in ms at speed 1 (must match .liquid in styles.ts). */
const FILL_MS = 600;
const COLOR_VARS: Record<keyof LithaColors, string[]> = {
    primary: ['--lc-primary'],
    secondary: ['--lc-surface'],
    accent: ['--lc-accent'],
    coffee: ['--lc-coffee'],
    text: ['--lc-ink']
};

const CLOSE_ICON = '<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function resolve (base: Resolved | null, options: LithaLoaderOptions): Resolved
{
    const prev = base ?? { ...DEFAULTS, messages: { ...MESSAGES } };
    const next: Resolved = {
        ...prev,
        ...Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)),
        colors: { ...prev.colors, ...options.colors },
        messages: { ...prev.messages, ...options.messages }
    } as Resolved;
    if (!isBeverage(next.beverage)) next.beverage = 'espresso';
    const speed = Number(next.animationSpeed);
    next.animationSpeed = Number.isFinite(speed) ? Math.min(4, Math.max(0.25, speed)) : 1;
    if (next.theme !== 'nuit') next.theme = 'litha';
    return next;
}

/**
 * A modal coffee break shown while something loads.
 *
 * ```js
 * const loader = new LithaLoader({ beverage: 'cappuccino' });
 * loader.start();
 * loader.setProgress(40);        // real progress, 0 – 100
 * await loader.complete();       // full cup; resolves when the popup closes
 * ```
 *
 * Events (the instance is an EventTarget): `start`, `progress` ({ value }), `ready`, `close` ({ completed, reason }), `destroy`.
 */
export class LithaLoader extends EventTarget
{
    private opts: Resolved;
    private _state: LithaState = 'idle';
    private _progress = 0;
    private indeterminate = false;
    private customMessage: string | null = null;
    private choosing = false;
    private chosen = false;
    private brewTimer = 0;
    private lastAnnounced = -1;
    private host: HTMLElement | null = null;
    private shadow: ShadowRoot | null = null;
    private els: {
        panel: HTMLElement; dialog: HTMLDialogElement; close: HTMLButtonElement; done: HTMLButtonElement; context: HTMLElement;
        machine: SVGSVGElement; bubbleTitle: HTMLElement; bubbleText: HTMLElement; bar: HTMLElement; pct: HTMLElement;
        status: HTMLElement; thanksTitle: HTMLElement; thanksText: HTMLElement; live: HTMLElement; brand: SVGTextElement;
        badgeTitle: HTMLElement; badgeTagline: HTMLElement; menu: HTMLElement;
    } | null = null;
    private fillTimer = 0;
    private autoTimer = 0;
    private returnFocus: HTMLElement | null = null;
    private sound: CoffeeSound | null = null;
    private resolveClosed: (() => void) | null = null;
    private closedPromise: Promise<void> = Promise.resolve();

    constructor (options: LithaLoaderOptions = {})
    {
        super();
        this.opts = resolve(null, options);
    }

    /** `idle` (not shown), `loading`, `ready` or `destroyed`. */
    get state (): LithaState { return this._state; }
    /** Last reported progress, 0 – 100. */
    get progress (): number { return this._progress; }
    get isIndeterminate (): boolean { return this.indeterminate; }
    /** The `<litha-coffee-loader>` host element while shown, else null. */
    get element (): HTMLElement | null { return this.host?.isConnected ? this.host : null; }
    /** Resolves when the current popup closes (immediately if none is open). */
    get closed (): Promise<void> { return this.closedPromise; }

    /**
     * Show the popup and start brewing. Calling start() while it is already open updates the options
     * without opening a second popup; it does not reset the coffee unless `indeterminate` changes it.
     */
    start (options: LithaLoaderOptions = {}): this
    {
        if (this._state === 'destroyed') throw new Error('LithaLoader: start() after destroy().');
        this.opts = resolve(this.opts, options);
        if (options.message !== undefined) this.customMessage = options.message;
        if (this._state !== 'idle')
        {
            if (options.indeterminate !== undefined && this._state === 'loading') this.indeterminate = options.indeterminate;
            this.applyOptions();
            this.render();
            return this;
        }
        this.indeterminate = this.opts.indeterminate;
        this.choosing = this.menuItems.length > 0;
        this.chosen = false;
        this._progress = 0;
        this.lastAnnounced = -1;
        this.customMessage = this.opts.message;
        this._state = 'loading';
        this.closedPromise = new Promise((r) => { this.resolveClosed = r; });
        this.build();
        this.applyOptions();
        const { dialog } = this.els!;
        const host = this.host!;
        (this.opts.container ?? document.body).append(host);
        if (this.opts.container) dialog.show();
        else
        {
            const active = document.activeElement;
            this.returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
            dialog.showModal();
        }
        this.render();
        // With a menu, start on the drinks rather than on the × button.
        if (this.choosing) this.els!.menu.querySelector<HTMLButtonElement>('button')?.focus();
        if (this.choosing) this.announce(`${this.opts.messages.menuTitle} ${this.opts.messages.choose}`);
        else this.announce(this.indeterminate ? `${this.opts.messages.greeting} ${this.opts.messages.brewing}` : `${this.opts.messages.greeting} 0 %`);
        if (this.opts.sound) this.soundPlayer().start();
        this.emit('start');
        return this;
    }

    /**
     * Report real progress from 0 to 100. The coffee never flows back up: lower values are ignored.
     * In indeterminate mode, the first call switches to determinate.
     */
    setProgress (value: number): this
    {
        if (this._state !== 'loading' || !Number.isFinite(value)) return this;
        const v = Math.min(100, Math.max(0, value));
        this.choosing = false;
        if (this.indeterminate) { this.indeterminate = false; this._progress = v; }
        else if (v <= this._progress) return this;
        else this._progress = v;
        this.render();
        this.announceMilestone();
        this.emit('progress', { value: this._progress });
        return this;
    }

    /** Replace the status line under the bar. Pass null to go back to the automatic messages. */
    setMessage (message: string | null): this
    {
        this.customMessage = message;
        this.render();
        return this;
    }

    /** Pick the drink. Can change while it pours. */
    setBeverage (beverage: Beverage): this
    {
        if (isBeverage(beverage)) { this.opts.beverage = beverage; this.render(); }
        return this;
    }

    /**
     * Pour a drink over a fixed time, then serve it: for an interactive coffee moment, not for
     * loading (use setProgress() with real progress for that). Defaults to a duration per drink.
     * Resolves when the popup closes.
     */
    brew (durationMs?: number): Promise<void>
    {
        if (this._state !== 'loading') return this.closedPromise;
        this.choosing = false;
        this.indeterminate = false;
        window.clearInterval(this.brewTimer);
        const total = Math.max(200, durationMs ?? BREW_MS[this.opts.beverage] / this.opts.animationSpeed);
        const begin = performance.now();
        const from = this._progress;
        const tick = (): void => {
            const t = Math.min(1, (performance.now() - begin) / total);
            if (t >= 1) { window.clearInterval(this.brewTimer); void this.complete(); }
            else this.setProgress(from + (100 - from) * t);
        };
        this.brewTimer = window.setInterval(tick, 120);
        tick();
        return this.closedPromise;
    }

    /**
     * Loading has finished: fill the cup to the brim, then show the ready message and the close button.
     * Resolves when the popup closes.
     */
    complete (): Promise<void>
    {
        if (this._state !== 'loading') return this.closedPromise;
        this.indeterminate = false;
        this._progress = 100;
        this.render();
        this.emit('progress', { value: 100 });
        window.clearTimeout(this.fillTimer);
        // Let the cup visibly reach the brim before announcing it.
        this.fillTimer = window.setTimeout(() => this.becomeReady(), this.reduced ? 0 : FILL_MS / this.opts.animationSpeed + 80);
        return this.closedPromise;
    }

    /** Hide the popup now, ready or not. The instance can start() again. */
    stop (): void
    {
        this.close('api');
    }

    /** Remove everything: element, listeners, timers, audio. The instance cannot be reused. */
    destroy (): void
    {
        if (this._state === 'destroyed') return;
        this.close('api');
        this.sound?.dispose();
        this.sound = null;
        this.host = null;
        this.shadow = null;
        this.els = null;
        this._state = 'destroyed';
        this.emit('destroy');
    }

    // ------------------------------------------------------------------ internals

    private get reduced (): boolean
    {
        const r = this.opts.reducedMotion;
        if (r === 'auto') return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        return r;
    }

    private soundPlayer (): CoffeeSound
    {
        this.sound ??= new CoffeeSound();
        return this.sound;
    }

    private emit (type: string, detail?: unknown): void
    {
        this.dispatchEvent(new CustomEvent(type, { detail }));
    }

    private build (): void
    {
        if (this.host) return;
        const host = document.createElement('litha-coffee-loader');
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = `<style>${STYLES}</style>
<div class="panel" part="panel">
  <dialog part="dialog" aria-labelledby="lc-title lc-context" aria-describedby="lc-bubble">
    <div class="shell">
    <div class="badge">${emblem()}<h2 id="lc-title"></h2><p class="tagline"></p></div>
    <button class="close" type="button">${CLOSE_ICON}</button>
    <div class="frame" part="frame">
      <p class="context" id="lc-context" hidden></p>
      <div class="body">
        <div class="scene" part="scene">${machineSvg('')}</div>
        <div class="side">
          <div class="host">
            <div class="holo">${museaSvg()}</div>
            <p class="bubble" id="lc-bubble"><strong></strong><span></span></p>
          </div>
          <div class="menu" role="group" aria-label="Choisissez votre boisson" hidden></div>
          <div class="progress" part="progress">
            <div class="bar-row">${cupIcon()}<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><span class="pct" aria-hidden="true">0 %</span></div>
            <p class="status"></p>
          </div>
        </div>
      </div>
      <div class="footer">
        <div class="thanks">${emblem()}<p><strong></strong><em></em></p><span style="transform:scaleX(-1)">${emblem()}</span></div>
        <button class="done" type="button" hidden></button>
      </div>
      <p class="sr" role="status" aria-live="polite" aria-atomic="true"></p>
    </div>
    </div>
  </dialog>
</div>`;
        const $ = <T extends Element>(sel: string): T => shadow.querySelector(sel) as T;
        this.els = {
            panel: $('.panel'), dialog: $('dialog'), close: $('.close'), done: $('.done'), context: $('.context'),
            machine: $('.machine'), bubbleTitle: $('.bubble strong'), bubbleText: $('.bubble span'), bar: $('.bar'),
            pct: $('.pct'), status: $('.status'), thanksTitle: $('.thanks strong'), thanksText: $('.thanks em'),
            live: $('.sr'), brand: $('.brand'), badgeTitle: $('#lc-title'), badgeTagline: $('.tagline'), menu: $('.menu')
        };
        const { dialog, close, done, panel } = this.els;
        close.addEventListener('click', () => this.close('visitor'));
        done.addEventListener('click', () => this.close('visitor'));
        // Native Escape on a modal dialog.
        dialog.addEventListener('cancel', (e) => {
            e.preventDefault();
            if (this.canDismiss) this.close('visitor');
        });
        // Escape for the inline (non-modal) variant.
        panel.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.opts.container && this.canDismiss) { e.preventDefault(); this.close('visitor'); }
        });
        // A dialog closed by other means (e.g. form method=dialog) still tears down.
        dialog.addEventListener('close', () => { if (this._state === 'loading' || this._state === 'ready') this.close('api'); });
        this.host = host;
        this.shadow = shadow;
    }

    private get canDismiss (): boolean
    {
        return this._state === 'ready' || (this._state === 'loading' && this.opts.dismissible);
    }

    private applyOptions (): void
    {
        if (!this.els || !this.host) return;
        const o = this.opts;
        const { panel, close, context, brand, badgeTitle, badgeTagline, bar, done, thanksTitle, thanksText } = this.els;
        this.host.dataset.theme = o.theme;
        for (const [key, vars] of Object.entries(COLOR_VARS) as Array<[keyof LithaColors, string[]]>)
        {
            for (const v of vars)
            {
                if (o.colors[key]) this.host.style.setProperty(v, o.colors[key]!);
                else this.host.style.removeProperty(v);
            }
        }
        if (o.colors.primary) this.host.style.setProperty('--lc-primary-dark', `color-mix(in srgb, ${o.colors.primary} 62%, black)`);
        else this.host.style.removeProperty('--lc-primary-dark');
        if (o.colors.primary) this.host.style.setProperty('--lc-primary-light', `color-mix(in srgb, ${o.colors.primary} 78%, white)`);
        else this.host.style.removeProperty('--lc-primary-light');
        panel.style.setProperty('--lc-speed', String(o.animationSpeed));
        panel.classList.toggle('inline', !!o.container);
        panel.classList.toggle('no-musea', !o.showMusea);
        panel.classList.toggle('no-machine', !o.showMachine);
        panel.classList.toggle('reduced', this.reduced);
        panel.classList.toggle('motion', o.reducedMotion === false);
        close.setAttribute('aria-label', o.messages.closeAria);
        context.textContent = o.title;
        context.hidden = !o.title;
        brand.textContent = o.brand;
        badgeTitle.textContent = o.brand;
        badgeTagline.textContent = o.tagline;
        bar.setAttribute('aria-label', o.messages.progressLabel);
        done.textContent = o.messages.closeLabel;
        thanksTitle.textContent = o.messages.thanksTitle;
        thanksText.textContent = o.messages.thanksText;
        this.buildMenu();
    }

    private get menuItems (): Beverage[]
    {
        const m = this.opts.menu;
        if (m === true) return Object.keys(BEVERAGES) as Beverage[];
        return Array.isArray(m) ? m.filter(isBeverage) : [];
    }

    private buildMenu (): void
    {
        if (!this.els) return;
        const { menu } = this.els;
        const items = this.menuItems;
        const current = [...menu.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.dataset.beverage).join();
        menu.hidden = items.length === 0;
        if (current === items.join()) return;
        menu.replaceChildren(...items.map((b) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.beverage = b;
            button.innerHTML = cupThumb(b);
            button.append(BEVERAGES[b].label);
            button.addEventListener('click', () => this.choose(b));
            return button;
        }));
    }

    /** The visitor picked a drink from the menu. */
    private choose (beverage: Beverage): void
    {
        if (this._state !== 'loading' || !this.choosing) return;
        this.choosing = false;
        this.chosen = true;
        this.opts.beverage = beverage;
        this.render();
        this.announce(`${BEVERAGES[beverage].label} : ${this.opts.messages.brewing}`);
        this.emit('select', { beverage });
    }

    private render (): void
    {
        if (!this.els || this._state === 'idle' || this._state === 'destroyed') return;
        const o = this.opts;
        const m = o.messages;
        const { panel, machine, bar, pct, status, bubbleTitle, bubbleText, close, done } = this.els;
        const ready = this._state === 'ready';
        const p = this._progress;
        const fill = ready ? 1 : this.indeterminate ? BREWING_FILL : p / 100;
        const stage = ready ? 'full' : stageFor(p);
        panel.style.setProperty('--p', String(p));
        panel.style.setProperty('--fill', String(fill * BEVERAGES[o.beverage].maxLevel));
        machine.dataset.beverage = o.beverage;
        const steam = ready ? 3 : this.indeterminate ? 1 : stage === 'almost' || stage === 'full' ? 3 : stage === 'half' ? 2 : stage === 'start' ? 1 : 0;
        panel.classList.toggle('is-empty', fill <= 0);
        panel.classList.toggle('is-pouring', !ready && (this.indeterminate || (p > 0 && p < 100)));
        panel.classList.toggle('is-indeterminate', !ready && this.indeterminate);
        panel.classList.toggle('is-ready', ready);
        panel.classList.toggle('is-choosing', this.choosing);
        for (const b of this.els.menu.querySelectorAll<HTMLButtonElement>('button'))
        {
            const picked = !this.choosing && b.dataset.beverage === o.beverage;
            b.setAttribute('aria-pressed', String(picked));
            // aria-disabled keeps the focus on the chosen drink while it pours.
            b.setAttribute('aria-disabled', String(!this.choosing));
        }
        for (let i = 1; i <= 3; i++) panel.classList.toggle(`steam-${i}`, steam === i);
        panel.dataset.stage = this.indeterminate && !ready ? 'brewing' : stage;

        if (this.indeterminate && !ready)
        {
            bar.removeAttribute('aria-valuenow');
            bar.setAttribute('aria-valuetext', m.indeterminateText);
            bar.setAttribute('aria-busy', 'true');
        }
        else
        {
            const rounded = Math.round(p);
            bar.setAttribute('aria-valuenow', String(rounded));
            bar.setAttribute('aria-valuetext', `${rounded} %`);
            bar.removeAttribute('aria-busy');
        }
        pct.textContent = `${Math.round(p)} %`;
        const readyText = this.chosen ? m.readyNamed.replace('{drink}', BEVERAGES[o.beverage].label.toLowerCase()) : m.ready;
        bubbleTitle.textContent = ready ? readyText : this.choosing ? m.menuTitle : m.greeting;
        bubbleText.textContent = ready ? m.readyDetail : this.choosing ? m.menuHint : m.intro;
        status.textContent = ready ? readyText : this.choosing ? m.choose : this.customMessage ?? (p >= 75 && !this.indeterminate ? m.almost : m.brewing);
        close.disabled = !this.canDismiss;
        done.hidden = !ready;
    }

    /** Announce 25 / 50 / 75 % once each, not every frame. */
    private announceMilestone (): void
    {
        const step = Math.floor(this._progress / 25) * 25;
        if (step > this.lastAnnounced && step > 0 && step < 100)
        {
            this.lastAnnounced = step;
            this.announce(step >= 75 ? `${this.opts.messages.almost} ${step} %` : `${this.opts.messages.brewing} ${step} %`);
        }
    }

    private announce (text: string): void
    {
        if (this.els) this.els.live.textContent = text;
    }

    private becomeReady (): void
    {
        if (this._state !== 'loading' || !this.els) return;
        this._state = 'ready';
        this.render();
        const m = this.opts.messages;
        const readyText = this.chosen ? m.readyNamed.replace('{drink}', BEVERAGES[this.opts.beverage].label.toLowerCase()) : m.ready;
        this.announce(`${readyText} ${m.thanksTitle} ${m.thanksText}`);
        const { dialog, done } = this.els;
        // Move focus to the close button only if focus is in the popup (do not steal it from the page).
        if (!this.opts.container || dialog.contains(this.shadow?.activeElement ?? null)) done.focus();
        if (this.opts.sound) this.soundPlayer().ready();
        this.emit('ready');
        if (this.opts.autoCloseMs !== null && this.opts.autoCloseMs >= 0)
        {
            this.autoTimer = window.setTimeout(() => this.close('auto'), this.opts.autoCloseMs);
        }
    }

    private close (reason: LithaCloseDetail['reason']): void
    {
        if (this._state !== 'loading' && this._state !== 'ready') return;
        const completed = this._state === 'ready';
        this._state = 'idle';
        window.clearTimeout(this.fillTimer);
        window.clearTimeout(this.autoTimer);
        window.clearInterval(this.brewTimer);
        this.choosing = false;
        const els = this.els;
        if (els?.dialog.open) els.dialog.close();
        this.host?.remove();
        const back = this.returnFocus;
        this.returnFocus = null;
        if (back?.isConnected) back.focus();
        const resolveClosed = this.resolveClosed;
        this.resolveClosed = null;
        this.emit('close', { completed, reason } satisfies LithaCloseDetail);
        resolveClosed?.();
    }
}
