/*
 * Styles for the loader's shadow root. Kept as a string so the package ships as plain ES modules
 * with no CSS loader. Colours are custom properties: override them from the page with
 * `litha-coffee-loader { --lc-primary: … }` or through the `colors` option.
 *
 * Every animation is CSS. Durations divide by --lc-speed (the `animationSpeed` option).
 */
export const STYLES: string = /* css */ `
:host {
  --lc-primary: #1f4a33; --lc-primary-dark: #12301f; --lc-primary-light: #2f6a49; --lc-recess: #173b28;
  --lc-outline: #0b1f14; --lc-cream: #f6ead0; --lc-beige: #d8bf92; --lc-accent: #d9a845; --lc-accent-dark: #8a6420;
  --lc-creme: #9a6038; --lc-cream-top: #ead1a2; --lc-latte: #d6b386;
  --lc-coffee: #5a2d14; --lc-coffee-dark: #3a1b0b; --lc-crema: #c98b4b; --lc-foam: #f7efdf;
  --lc-chrome: #d5dadd; --lc-chrome-dark: #8c959b; --lc-glass: rgb(232 246 250 / .85); --lc-steam: #fbf5ea;
  --lc-wall: #efdfbd; --lc-wall-stripe: rgb(255 255 255 / .22); --lc-counter: #8b5a34; --lc-counter-light: #b07a4a;
  --lc-surface: #fbf3e2; --lc-ink: #2a1a10; --lc-ink-soft: #5b4532; --lc-on-primary: #fbf1dc; --lc-focus: #78f2eb;
  --lc-speed: 1;
  --lc-font: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif;
  font-family: var(--lc-font);
  color: var(--lc-ink);
}
:host([data-theme="nuit"]) {
  --lc-primary: #24402f; --lc-primary-dark: #101d15; --lc-primary-light: #3b6149; --lc-recess: #13241a;
  --lc-wall: #2b3a2f; --lc-wall-stripe: rgb(255 255 255 / .04); --lc-counter: #4a301c; --lc-counter-light: #6b4528;
  --lc-surface: #20170f; --lc-cream: #e9dcc0; --lc-beige: #6f5a3d; --lc-ink: #f6ead0; --lc-ink-soft: #d5c4a4;
}
* { box-sizing: border-box; }
.sr { position: absolute; top: 0; left: 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

dialog { border: 0; padding: 0; margin: auto; background: transparent; color: inherit; overflow: visible;
  width: min(94vw, 820px); max-width: none; max-height: none; }
dialog::backdrop { background: rgb(10 7 14 / .66); }
dialog:not([open]) { display: none; }
.inline dialog { position: relative; inset: auto; margin: 0 auto; width: 100%; }

/* ---------- frame ---------- */
.shell { position: relative; margin: 44px 10px 10px; container-type: inline-size; }
.frame { position: relative; padding: 56px clamp(12px, 3cqi, 22px) 16px;
  background: var(--lc-surface); border: 3px solid var(--lc-accent); border-radius: 16px;
  box-shadow: 0 0 0 5px var(--lc-primary-dark), 0 0 0 7px var(--lc-accent-dark), 0 26px 70px rgb(0 0 0 / .55);
  max-height: calc(100dvh - 80px); overflow: auto; overscroll-behavior: contain; }
.inline .frame { box-shadow: 0 0 0 5px var(--lc-primary-dark), 0 0 0 7px var(--lc-accent-dark), 0 14px 32px rgb(0 0 0 / .25); max-height: none; }
.badge { position: absolute; z-index: 2; top: -40px; left: 50%; transform: translateX(-50%); min-width: min(300px, 70%);
  padding: 8px 30px 9px; text-align: center; color: var(--lc-on-primary);
  background: linear-gradient(var(--lc-primary-light), var(--lc-primary) 45%, var(--lc-primary-dark));
  border: 3px solid var(--lc-accent); border-radius: 22px 22px 14px 14px; box-shadow: 0 6px 0 var(--lc-primary-dark); }
.badge .emblem { width: 28px; height: auto; color: var(--lc-accent); display: block; margin: 0 auto 2px; shape-rendering: crispEdges; }
.badge h2 { margin: 0; font: 800 clamp(1.4rem, 6cqi, 2.2rem)/1 var(--lc-font); letter-spacing: .14em; }
.badge p { margin: 3px 0 0; font: 600 .78rem/1 var(--lc-font); letter-spacing: .34em; text-transform: uppercase; }
.close { position: absolute; top: -16px; right: -16px; width: 48px; height: 48px; border-radius: 50%;
  display: grid; place-items: center; cursor: pointer; z-index: 2;
  background: var(--lc-primary-dark); color: var(--lc-on-primary); border: 3px solid var(--lc-accent);
  box-shadow: 0 4px 0 rgb(0 0 0 / .35); }
.close svg { width: 18px; height: 18px; }
.close:disabled { opacity: .45; cursor: not-allowed; }
.close:not(:disabled):hover { background: var(--lc-primary); }
button:focus-visible { outline: 3px solid var(--lc-focus); outline-offset: 3px; }
.context { margin: 0 0 10px; text-align: center; color: var(--lc-ink-soft); font-size: .9rem; font-weight: 600; }

/* ---------- layout ---------- */
.body { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: clamp(12px, 2vw, 20px); align-items: stretch; }
.no-machine .body { grid-template-columns: 1fr; }
.no-machine .scene { display: none; }
.scene { position: relative; display: grid; place-items: end center; overflow: hidden; border-radius: 12px; min-height: 240px;
  background: radial-gradient(70% 60% at 50% 35%, rgb(255 246 220 / .7), transparent 70%),
    repeating-linear-gradient(90deg, var(--lc-wall-stripe) 0 16px, transparent 16px 32px), var(--lc-wall);
  border: 2px solid var(--lc-outline); box-shadow: inset 0 0 0 2px rgb(255 255 255 / .1), inset 0 -40px 50px -30px rgb(0 0 0 / .25); }
.machine { width: min(100%, 380px); height: auto; display: block; padding: 7% 7% 0; overflow: visible; image-rendering: pixelated; }
.brand { font: 700 5.2px/1 var(--lc-font); letter-spacing: .6px; }
.side { display: grid; gap: 12px; align-content: center; }

/* ---------- MUSEA and her bubble ---------- */
.host { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: center; }
.no-musea .host { grid-template-columns: 1fr; }
.no-musea .holo { display: none; }
.holo { width: clamp(56px, 13cqi, 90px); filter: drop-shadow(0 0 6px rgb(120 242 235 / .75)); animation: float calc(3.2s / var(--lc-speed)) ease-in-out infinite; }
.musea { width: 100%; height: auto; display: block; opacity: .92;
  -webkit-mask-image: repeating-linear-gradient(#000 0 3px, rgb(0 0 0 / .5) 3px 4px); mask-image: repeating-linear-gradient(#000 0 3px, rgb(0 0 0 / .5) 3px 4px); animation: flicker calc(5s / var(--lc-speed)) steps(1) infinite; }
.arm-wave { display: none; }
.is-ready .arm-wave { display: inline; }
.is-ready .arm-present { display: none; }
.bubble { position: relative; margin: 0; padding: 12px 14px; border-radius: 14px; background: #fffaf0; color: #2a1a10;
  border: 2px solid var(--lc-beige); box-shadow: 0 3px 0 rgb(0 0 0 / .12); }
.bubble::before { content: ""; position: absolute; left: -9px; top: 50%; width: 14px; height: 14px; background: inherit;
  border-left: 2px solid var(--lc-beige); border-bottom: 2px solid var(--lc-beige); transform: translateY(-50%) rotate(45deg); }
.no-musea .bubble::before { display: none; }
.bubble strong { display: block; font-size: clamp(1.02rem, 2.2vw, 1.22rem); line-height: 1.25; }
.bubble span { display: block; margin-top: 3px; font-size: .95rem; line-height: 1.4; color: #4d3a28; }
.bubble span:empty { display: none; }

/* ---------- drink menu ---------- */
.menu { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.menu[hidden] { display: none; }
.menu button { display: grid; justify-items: center; gap: 4px; min-height: 44px; padding: 8px 6px 7px; border-radius: 12px; cursor: pointer;
  background: #fffaf0; color: #2a1a10; border: 2px solid var(--lc-beige); font: 650 .86rem/1.15 var(--lc-font); text-align: center;
  transition: transform .15s, border-color .15s, background .15s; }
.menu button:hover:not([aria-disabled="true"]) { border-color: var(--lc-primary-light); transform: translateY(-2px); }
.menu button[aria-pressed="true"] { background: var(--lc-primary); color: var(--lc-on-primary); border-color: var(--lc-accent); }
.menu button[aria-disabled="true"]:not([aria-pressed="true"]) { opacity: .45; cursor: default; }
.menu .thumb { width: 40px; height: auto; display: block; }
.menu .thumb .surface, .menu .thumb .liquid-dark { opacity: 1; }
.menu .thumb .shine { display: none; }
.is-choosing .progress { opacity: .6; }

/* ---------- progress ---------- */
.progress { padding: 12px 14px; border-radius: 12px; display: grid; gap: 8px;
  background: var(--lc-primary-dark); color: var(--lc-on-primary); border: 2px solid var(--lc-primary-light); }
.bar-row { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center; }
.cup-icon { width: 24px; height: auto; color: var(--lc-cream); }
.bar { position: relative; height: 16px; border-radius: 999px; overflow: hidden; background: #0a1a11; border: 2px solid var(--lc-beige); }
.bar > i { position: absolute; inset: 0 auto 0 0; width: calc(var(--p, 0) * 1%); border-radius: inherit;
  background: linear-gradient(90deg, var(--lc-crema), #f3dfb6); transition: width calc(.45s / var(--lc-speed)) ease-out; }
.is-indeterminate .bar > i { width: 34%; animation: slide calc(1.5s / var(--lc-speed)) ease-in-out infinite; }
.pct { min-width: 4.2ch; text-align: right; font-weight: 800; font-size: 1.15rem; font-variant-numeric: tabular-nums; }
.is-indeterminate .pct { visibility: hidden; }
.status { margin: 0; text-align: center; font-size: .95rem; line-height: 1.4; }

/* ---------- footer ---------- */
.footer { margin-top: 14px; display: grid; justify-items: center; gap: 10px; text-align: center; }
.thanks { display: grid; grid-template-columns: auto auto auto; align-items: center; gap: 12px; opacity: .55; transition: opacity .4s; }
.is-ready .thanks { opacity: 1; }
.thanks .emblem { width: 22px; color: var(--lc-primary-light); }
.thanks strong { display: block; font-size: 1.2rem; color: var(--lc-ink); }
.thanks em { display: block; color: var(--lc-ink-soft); }
.done { min-height: 44px; padding: 8px 22px; border-radius: 999px; cursor: pointer; font: 700 1rem var(--lc-font);
  background: var(--lc-primary); color: var(--lc-on-primary); border: 2px solid var(--lc-accent); box-shadow: 0 3px 0 var(--lc-primary-dark); }
.done:hover { background: var(--lc-primary-light); }
.done[hidden] { display: none; }

/* ---------- machine animation ---------- */
.drink { display: none; }
.machine[data-beverage="ristretto"] .drink[data-beverage="ristretto"],
.machine[data-beverage="espresso"] .drink[data-beverage="espresso"],
.machine[data-beverage="long"] .drink[data-beverage="long"],
.machine[data-beverage="creme"] .drink[data-beverage="creme"],
.machine[data-beverage="cappuccino"] .drink[data-beverage="cappuccino"],
.machine[data-beverage="latte"] .drink[data-beverage="latte"] { display: inline; }
.liquid { transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(var(--fill, 0));
  transition: transform calc(.6s / var(--lc-speed)) cubic-bezier(.3,.7,.4,1); }
.liquid-dark { opacity: min(1, calc(var(--fill, 0) * 6)); }
.surface { transform: translateY(calc(var(--fill, 0) * var(--h) * -1)); transition: transform calc(.6s / var(--lc-speed)) cubic-bezier(.3,.7,.4,1); }
.is-empty .surface, .is-empty .liquid-dark { opacity: 0; }
.shine { opacity: 0; }
.is-pouring .shine { opacity: .8; animation: ripple calc(.7s / var(--lc-speed)) steps(4) infinite; }
.glint { opacity: .45; }
.streams { transform-box: fill-box; transform-origin: 50% 0; transform: scaleY(0); opacity: 0;
  transition: transform calc(.35s / var(--lc-speed)) ease-in, opacity .2s; }
.is-pouring .streams { transform: scaleY(1); opacity: 1; }
.stream-flow { stroke: var(--lc-crema); stroke-width: 1; stroke-dasharray: 1 3; animation: pour calc(.32s / var(--lc-speed)) linear infinite; }
.drip { opacity: 0; }
.is-ready .drip { animation: drip calc(.9s / var(--lc-speed)) ease-in 1 forwards; }
.needle { transform-box: view-box; transform-origin: 23px 30px; transform: rotate(-70deg); transition: transform calc(.8s / var(--lc-speed)) ease-out; }
.is-pouring .needle { transform: rotate(35deg); animation: quiver calc(.5s / var(--lc-speed)) steps(2) infinite; }
.is-ready .needle { transform: rotate(-20deg); }
.lamp { fill: #6b4a2a; }
.is-pouring .lamp { fill: #ff9a3c; animation: blink calc(1s / var(--lc-speed)) steps(2) infinite; }
.is-ready .lamp { fill: #6dff9e; }
.steam { opacity: 0; transition: opacity calc(.8s / var(--lc-speed)); }
.steam-1 .steam { opacity: .45; }
.steam-2 .steam { opacity: .75; }
.steam-3 .steam { opacity: 1; }
.puff { animation: rise calc(2.4s / var(--lc-speed)) ease-out infinite; animation-delay: calc(var(--i) * -.4s / var(--lc-speed)); }
.sparkles { opacity: 0; }
.is-ready .sparkles { opacity: 1; }
.is-ready .sparkle { transform-box: fill-box; transform-origin: center; animation: twinkle calc(1.6s / var(--lc-speed)) ease-in-out infinite; animation-delay: calc(var(--i) * .45s / var(--lc-speed)); }
.is-ready .cup { animation: serve calc(.7s / var(--lc-speed)) ease-out 1; }
.cup { transform-box: fill-box; transform-origin: 50% 100%; }

@keyframes slide { 0% { left: -34%; } 100% { left: 100%; } }
@keyframes pour { to { stroke-dashoffset: -8; } }
@keyframes ripple { 0% { transform: translateX(0); } 100% { transform: translateX(6px); } }
@keyframes drip { 0% { opacity: 1; transform: translateY(0); } 85% { opacity: 1; } 100% { opacity: 0; transform: translateY(12px); } }
@keyframes quiver { 50% { transform: rotate(40deg); } }
@keyframes blink { 50% { fill: #ffd18a; } }
@keyframes rise { 0% { transform: translateY(2px); opacity: 0; } 25% { opacity: .9; } 100% { transform: translateY(-14px); opacity: 0; } }
@keyframes twinkle { 0%, 100% { transform: scale(.4); opacity: 0; } 50% { transform: scale(1); opacity: 1; } }
@keyframes serve { 0% { transform: scale(1); } 40% { transform: scale(1.06, .96); } 100% { transform: scale(1); } }
@keyframes float { 50% { transform: translateY(-4px); } }
@keyframes flicker { 0%, 100% { opacity: .92; } 47% { opacity: .92; } 48% { opacity: .7; } 49% { opacity: .95; } }

/* ---------- reduced motion: keep the states, drop the movement ---------- */
.reduced *, .reduced *::before, .reduced *::after { animation: none !important; transition: none !important; }
.reduced .steam-1 .puff, .reduced.steam-1 .puff, .reduced.steam-2 .puff, .reduced.steam-3 .puff { opacity: .7; }
.reduced.is-indeterminate .bar > i { left: 0; width: 100%; opacity: .55; }
@media (prefers-reduced-motion: reduce) {
  .panel:not(.motion) *, .panel:not(.motion) *::before, .panel:not(.motion) *::after { animation: none !important; transition: none !important; }
}

/* ---------- narrow panels (container query: works inline and in the modal) ---------- */
@container (max-width: 600px) {
  .frame { padding-top: 48px; }
  .body { grid-template-columns: 1fr; }
  .scene { min-height: 0; }
  .machine { width: min(72%, 240px); padding: 4% 4% 2%; }
  .badge { padding: 6px 20px 7px; }
}
@media (max-width: 480px) {
  .shell { margin-inline: 4px; }
  .close { right: -4px; }
}
@media (max-height: 560px) and (min-width: 641px) {
  .frame { padding-top: 44px; }
  .machine { width: min(100%, 250px); }
}
`;
