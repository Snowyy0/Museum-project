/*
 * litha-coffee-loader
 * A modal loading indicator shaped like an espresso machine. The glass fills with the real progress
 * you report; when loading completes the coffee is ready and the popup can be closed.
 * No dependency, no network request, no storage. Works with any framework or none.
 */

export type Drink = 'espresso' | 'long' | 'cappuccino';

export interface LithaLoaderOptions {
    /** Heading of the popup. */
    title?: string;
    /** Message under the machine while loading. */
    message?: string;
    /** Message once the coffee is ready. */
    readyMessage?: string;
    /** Initial drink. The visitor can change it while it pours. */
    drink?: Drink;
    /** Label of the button that closes the popup once ready. */
    closeLabel?: string;
    /** Close automatically this many ms after the coffee is ready. `null` waits for the visitor. */
    autoCloseMs?: number | null;
    /** The glass never fills faster than this (ms for a full glass) so the pour reads as motion. */
    minFillMs?: number;
    /** Brand line on the machine. */
    brand?: string;
    /** Show the drink selector. */
    showDrinks?: boolean;
    /** 'auto' follows prefers-reduced-motion. */
    reducedMotion?: boolean | 'auto';
}

export interface CoffeeLoaderHandle {
    readonly element: LithaCoffeeLoaderElement;
    /** Report real progress between 0 and 1. Values never go backwards. */
    setProgress (value: number): void;
    setMessage (message: string): void;
    /** Mark loading as finished. Resolves when the popup has closed. */
    complete (): Promise<void>;
    /** Close immediately, ready or not (e.g. on error). */
    close (): void;
    /** Resolves when the popup has closed. */
    readonly closed: Promise<void>;
}

const DRINKS: Record<Drink, { label: string; level: number; foam: number }> = {
    espresso: { label: 'Espresso', level: 0.42, foam: 0 },
    long: { label: 'Café long', level: 0.82, foam: 0 },
    cappuccino: { label: 'Cappuccino', level: 0.56, foam: 0.26 }
};

const DEFAULTS: Required<Omit<LithaLoaderOptions, 'reducedMotion'>> & { reducedMotion: boolean | 'auto' } = {
    title: 'Litha Coffee Loading…',
    message: 'Faites couler le café, pas les performances !',
    readyMessage: 'Votre café est prêt.',
    drink: 'espresso',
    closeLabel: 'Déguster',
    autoCloseMs: null,
    minFillMs: 1200,
    brand: 'LITHA',
    showDrinks: true,
    reducedMotion: 'auto'
};

const GLASS = { x: 112, y: 150, w: 56, h: 64 };

const TEMPLATE = /* html */ `
<style>
  :host { --litha-primary: #0f5c3c; --litha-primary-dark: #093a26; --litha-chrome: #e9e4da; --litha-coffee: #4a2512;
          --litha-crema: #c98b4b; --litha-foam: #f3e6cf; --litha-surface: #2a1d16; --litha-text: #fff1d5;
          --litha-accent: #ffd38a; --litha-focus: #78f2eb; font-family: system-ui, sans-serif; }
  dialog { border: 0; padding: 0; background: transparent; color: var(--litha-text); max-width: min(92vw, 560px); width: 100%; }
  dialog::backdrop { background: rgb(10 6 4 / 0.72); }
  .panel { background: var(--litha-surface); border: 4px double var(--litha-text); padding: 20px; display: grid; gap: 14px; }
  h2 { margin: 0; font: 700 1.1rem/1.3 system-ui, sans-serif; letter-spacing: .02em; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .close { min-width: 44px; min-height: 44px; border: 2px solid var(--litha-text); background: transparent; color: var(--litha-text); font-size: 1.2rem; cursor: pointer; }
  .close:disabled { opacity: .35; cursor: not-allowed; }
  .stage { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: center; }
  svg { width: 100%; height: auto; display: block; shape-rendering: crispEdges; }
  .side { display: grid; gap: 10px; }
  .bar { height: 18px; border: 2px solid var(--litha-accent); background: #120b07; position: relative; }
  .bar > i { position: absolute; inset: 2px auto 2px 2px; background: repeating-linear-gradient(90deg, #3fa66f 0 8px, #2e8a59 8px 12px); width: 0; }
  .pct { font-variant-numeric: tabular-nums; font-weight: 700; }
  .msg { margin: 0; line-height: 1.5; }
  .drinks { display: flex; gap: 8px; flex-wrap: wrap; border: 0; padding: 0; margin: 0; }
  .drinks legend { font-size: .85rem; margin-bottom: 4px; }
  .drinks button { min-height: 44px; padding: 6px 10px; border: 2px solid var(--litha-text); background: transparent; color: var(--litha-text); cursor: pointer; font: inherit; }
  .drinks button[aria-pressed="true"] { background: var(--litha-text); color: var(--litha-surface); }
  .done { min-height: 44px; border: 2px solid var(--litha-accent); background: var(--litha-primary); color: #fff; font: 700 1rem system-ui, sans-serif; cursor: pointer; }
  .done:disabled { background: transparent; color: var(--litha-text); opacity: .5; cursor: progress; }
  button:focus-visible { outline: 3px solid var(--litha-focus); outline-offset: 2px; }
  .stream { stroke-dasharray: 4 3; animation: pour .35s linear infinite; }
  .steam path { opacity: 0; }
  .ready .steam path { animation: steam 2.4s ease-in-out infinite; }
  .ready .steam path:nth-child(2) { animation-delay: .8s; }
  .ready .steam path:nth-child(3) { animation-delay: 1.6s; }
  .beans circle { animation: bean 1.6s ease-in-out infinite; }
  .beans circle:nth-child(2n) { animation-delay: .4s; }
  .beans circle:nth-child(3n) { animation-delay: .9s; }
  .light { animation: blink 1s steps(2) infinite; }
  .ready .light { animation: none; fill: #5dff9d; }
  @keyframes pour { to { stroke-dashoffset: -7; } }
  @keyframes steam { 0% { opacity: 0; transform: translateY(6px); } 30% { opacity: .8; } 100% { opacity: 0; transform: translateY(-14px); } }
  @keyframes bean { 50% { transform: translateY(-2px); } }
  @keyframes blink { 50% { fill: #ffb347; } }
  .reduced *, .reduced .steam path { animation: none !important; }
  .reduced.ready .steam path { opacity: .7; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (max-width: 480px) { .stage { grid-template-columns: 1fr; } svg { max-width: 220px; margin: 0 auto; } }
</style>
<dialog part="dialog" aria-labelledby="t" aria-describedby="m">
  <div class="panel" part="panel">
    <h2><span id="t"></span><button class="close" type="button" aria-label="Fermer" disabled>×</button></h2>
    <div class="stage">
      <svg viewBox="0 0 280 260" aria-hidden="true">
        <defs><clipPath id="glass-clip"><rect x="${GLASS.x + 3}" y="${GLASS.y}" width="${GLASS.w - 6}" height="${GLASS.h - 3}"/></clipPath></defs>
        <!-- hopper with beans -->
        <rect x="86" y="8" width="108" height="34" fill="#cfe7df" fill-opacity=".35" stroke="var(--litha-chrome)" stroke-width="3"/>
        <g class="beans" fill="#5a3214">${[100, 116, 132, 148, 164, 178, 108, 124, 140, 156, 172].map((x, i) => `<circle cx="${x}" cy="${i < 6 ? 34 : 26}" r="5"/>`).join('')}</g>
        <rect x="120" y="42" width="40" height="10" fill="var(--litha-chrome)"/>
        <!-- body -->
        <rect x="40" y="52" width="200" height="88" fill="var(--litha-primary)" stroke="var(--litha-primary-dark)" stroke-width="4"/>
        <rect x="52" y="64" width="64" height="40" fill="var(--litha-chrome)"/>
        <text x="84" y="90" text-anchor="middle" font-family="monospace" font-weight="700" font-size="15" fill="var(--litha-primary)" class="brand"></text>
        <circle cx="178" cy="82" r="20" fill="#f6f1e6" stroke="var(--litha-chrome)" stroke-width="4"/>
        <line class="needle" x1="178" y1="82" x2="178" y2="66" stroke="#b3261e" stroke-width="3" style="transform-origin:178px 82px"/>
        <circle class="light" cx="222" cy="66" r="5" fill="#ff7a00"/>
        <rect x="56" y="114" width="44" height="12" fill="var(--litha-primary-dark)"/>
        <!-- group head and spouts -->
        <rect x="104" y="140" width="72" height="10" fill="var(--litha-chrome)"/>
        <rect x="176" y="142" width="44" height="6" fill="#2b2b2b"/>
        <rect x="124" y="150" width="8" height="6" fill="#9a958c"/><rect x="148" y="150" width="8" height="6" fill="#9a958c"/>
        <g class="streams" stroke="var(--litha-coffee)" stroke-width="3">
          <line class="stream" x1="128" y1="156" x2="128" y2="210"/><line class="stream" x1="152" y1="156" x2="152" y2="210"/>
        </g>
        <!-- glass -->
        <g clip-path="url(#glass-clip)">
          <rect class="coffee" x="${GLASS.x}" y="${GLASS.y + GLASS.h}" width="${GLASS.w}" height="0" fill="var(--litha-coffee)"/>
          <rect class="crema" x="${GLASS.x}" y="${GLASS.y + GLASS.h}" width="${GLASS.w}" height="0" fill="var(--litha-crema)"/>
          <rect class="foam" x="${GLASS.x}" y="${GLASS.y + GLASS.h}" width="${GLASS.w}" height="0" fill="var(--litha-foam)"/>
        </g>
        <path d="M${GLASS.x} ${GLASS.y} v${GLASS.h} h${GLASS.w} v-${GLASS.h}" fill="none" stroke="#e8f6ff" stroke-opacity=".9" stroke-width="3"/>
        <rect x="${GLASS.x + 8}" y="${GLASS.y + 8}" width="4" height="40" fill="#fff" fill-opacity=".35"/>
        <g class="steam" stroke="#f4efe6" stroke-width="3" fill="none" stroke-linecap="round">
          <path d="M126 144 q-6 -8 0 -16 q6 -8 0 -16"/><path d="M140 144 q6 -8 0 -16 q-6 -8 0 -16"/><path d="M154 144 q-6 -8 0 -16 q6 -8 0 -16"/>
        </g>
        <!-- drip tray and base -->
        <rect x="92" y="214" width="96" height="10" fill="#3a3a3a" stroke="var(--litha-chrome)" stroke-width="2"/>
        <rect x="40" y="224" width="200" height="22" fill="var(--litha-primary)" stroke="var(--litha-primary-dark)" stroke-width="4"/>
      </svg>
      <div class="side">
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Chargement"><i></i></div>
        <span class="pct" aria-hidden="true">0 %</span>
        <p class="msg" id="m"></p>
        <fieldset class="drinks"><legend>Votre boisson</legend></fieldset>
        <button class="done" type="button" disabled></button>
        <p class="sr" role="status"></p>
      </div>
    </div>
  </div>
</dialog>`;

export class LithaCoffeeLoaderElement extends HTMLElement
{
    private opts = { ...DEFAULTS };
    private root: ShadowRoot;
    private dialog!: HTMLDialogElement;
    private target = 0;
    private shown = 0;
    private finished = false;
    private ready = false;
    private raf = 0;
    private last = 0;
    private autoTimer = 0;
    private returnFocus: Element | null = null;
    private resolveClosed!: () => void;
    readonly closed: Promise<void>;

    constructor ()
    {
        super();
        this.root = this.attachShadow({ mode: 'open' });
        this.closed = new Promise((r) => { this.resolveClosed = r; });
    }

    configure (options: LithaLoaderOptions): this
    {
        this.opts = { ...DEFAULTS, ...options };
        return this;
    }

    private get reduced (): boolean
    {
        const r = this.opts.reducedMotion;
        if (r === 'auto') return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        return r;
    }

    private $<T extends Element> (sel: string): T
    {
        return this.root.querySelector(sel) as T;
    }

    open (): this
    {
        this.root.innerHTML = TEMPLATE;
        this.dialog = this.$('dialog');
        this.$('#t').textContent = this.opts.title;
        this.$('#m').textContent = this.opts.message;
        this.$('.brand').textContent = this.opts.brand;
        const done = this.$<HTMLButtonElement>('.done');
        done.textContent = 'Préparation…';
        done.addEventListener('click', () => this.close());
        this.$<HTMLButtonElement>('.close').addEventListener('click', () => this.close());
        this.dialog.addEventListener('cancel', (e) => { if (!this.ready) e.preventDefault(); });
        this.dialog.addEventListener('close', () => this.teardown());
        this.$('.panel').classList.toggle('reduced', this.reduced);

        const fs = this.$<HTMLFieldSetElement>('.drinks');
        if (this.opts.showDrinks)
        {
            for (const key of Object.keys(DRINKS) as Drink[])
            {
                const b = document.createElement('button');
                b.type = 'button';
                b.dataset.drink = key;
                b.textContent = DRINKS[key].label;
                b.addEventListener('click', () => this.setDrink(key));
                fs.append(b);
            }
        }
        else fs.hidden = true;
        this.setDrink(this.opts.drink);

        this.returnFocus = document.activeElement;
        if (!this.isConnected) document.body.append(this);
        this.dialog.showModal();
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.tick);
        return this;
    }

    setDrink (drink: Drink): void
    {
        this.opts.drink = drink;
        this.root.querySelectorAll<HTMLButtonElement>('.drinks button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.drink === drink)));
        this.render();
    }

    setProgress (value: number): void
    {
        if (!Number.isFinite(value)) return;
        this.target = Math.max(this.target, Math.min(1, Math.max(0, value)));
    }

    setMessage (message: string): void
    {
        if (!this.ready) this.$('#m').textContent = message;
    }

    complete (): Promise<void>
    {
        this.finished = true;
        this.target = 1;
        return this.closed;
    }

    close (): void
    {
        if (this.dialog?.open) this.dialog.close();
        else this.teardown();
    }

    private tick = (now: number): void =>
    {
        const dt = now - this.last;
        this.last = now;
        const maxStep = this.reduced ? 1 : dt / Math.max(1, this.opts.minFillMs);
        this.shown = Math.min(this.target, this.shown + maxStep);
        this.render();
        if (this.finished && this.shown >= 1 && !this.ready) this.becomeReady();
        if (this.dialog.open) this.raf = requestAnimationFrame(this.tick);
    };

    private render (): void
    {
        if (!this.dialog) return;
        const pct = Math.round(this.shown * 100);
        const bar = this.$<HTMLElement>('.bar');
        bar.setAttribute('aria-valuenow', String(pct));
        (bar.firstElementChild as HTMLElement).style.width = `calc(${pct}% - 4px)`;
        this.$('.pct').textContent = `${pct} %`;
        this.$<SVGElement>('.needle').style.transform = `rotate(${-120 + this.shown * 240}deg)`;
        const d = DRINKS[this.opts.drink];
        const total = GLASS.h * d.level * this.shown;
        const coffeeH = Math.max(0, total - GLASS.h * d.foam * this.shown);
        const foamH = total - coffeeH;
        const bottom = GLASS.y + GLASS.h - 3;
        const set = (sel: string, y: number, h: number): void => {
            const r = this.$<SVGRectElement>(sel);
            r.setAttribute('y', String(y));
            r.setAttribute('height', String(Math.max(0, h)));
        };
        set('.coffee', bottom - coffeeH, coffeeH);
        const crema = d.foam === 0 && coffeeH > 4 ? 3 : 0;
        set('.crema', bottom - coffeeH, crema);
        set('.foam', bottom - total, foamH);
        this.$<SVGGElement>('.streams').style.display = this.ready || this.shown <= 0 ? 'none' : '';
    }

    private becomeReady (): void
    {
        this.ready = true;
        this.$('.panel').classList.add('ready');
        this.$('#m').textContent = this.opts.readyMessage;
        this.$('[role="status"]').textContent = this.opts.readyMessage;
        const done = this.$<HTMLButtonElement>('.done');
        done.disabled = false;
        done.textContent = this.opts.closeLabel;
        this.$<HTMLButtonElement>('.close').disabled = false;
        done.focus();
        this.dispatchEvent(new CustomEvent('litha-ready', { bubbles: true, composed: true }));
        if (this.opts.autoCloseMs !== null) this.autoTimer = window.setTimeout(() => this.close(), this.opts.autoCloseMs);
    }

    private teardown (): void
    {
        cancelAnimationFrame(this.raf);
        clearTimeout(this.autoTimer);
        this.remove();
        if (this.returnFocus instanceof HTMLElement && this.returnFocus.isConnected) this.returnFocus.focus();
        this.dispatchEvent(new CustomEvent('litha-close'));
        this.resolveClosed();
    }
}

if (typeof customElements !== 'undefined' && !customElements.get('litha-coffee-loader'))
{
    customElements.define('litha-coffee-loader', LithaCoffeeLoaderElement);
}

/** Open the loader as a modal popup and get a handle to drive it with real progress. */
export function openCoffeeLoader (options: LithaLoaderOptions = {}): CoffeeLoaderHandle
{
    const el = (document.createElement('litha-coffee-loader') as LithaCoffeeLoaderElement).configure(options).open();
    return {
        element: el,
        setProgress: (v) => el.setProgress(v),
        setMessage: (m) => el.setMessage(m),
        complete: () => el.complete(),
        close: () => el.close(),
        closed: el.closed
    };
}

/** Wrap a promise: the glass fills with the reported progress and the popup stays until the coffee is served. */
export async function withCoffee<T> (task: (report: (progress: number) => void) => Promise<T>, options: LithaLoaderOptions = {}): Promise<T>
{
    const h = openCoffeeLoader(options);
    try
    {
        const result = await task((p) => h.setProgress(p));
        await h.complete();
        return result;
    }
    catch (error)
    {
        h.close();
        throw error;
    }
}
