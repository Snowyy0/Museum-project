# litha-coffee-loader

A coffee break while your page loads. This loader shows a modal popup with a pixel-art **Litha Espresso** machine. The cup under the spouts fills at the pace of the **real** progress you report. When loading finishes, the stream stops, the cup sparkles and the visitor closes the popup.

It was built for the Nuit de l'Info 2026 « Litha Coffee Loading » challenge. In MUSEA 2046 it opens when the visitor enters the Litha café counter, with a drink menu.

- **Vanilla JavaScript.** There is no dependency and no framework. It works in React, Vue, Svelte, Angular, Phaser or plain HTML.
- **Honest progress.** The cup level is the value you pass to `setProgress()`. The loader never fakes a percentage. If the progress is unknown, use indeterminate mode: the machine brews without a number.
- **Accessible.** It uses a native modal `<dialog>` with a name, a labelled `progressbar`, milestone announcements through a polite live region, Escape, initial focus and focus restoration. Every control is reachable from the keyboard.
- **Light.** The art is inline SVG made of crisp pixel rectangles, about 45 kB unminified for the whole package. All motion is CSS, so there is no `requestAnimationFrame` loop. It makes no network request, sets no cookie, uses no storage and loads no font.
- **Respectful.** It honours `prefers-reduced-motion`. Sound is off by default.

## Install

```sh
npm install litha-coffee-loader
```

The package ships native ES modules with TypeScript declarations. Use it with a bundler, or straight from the browser:

```html
<script type="module">
  import { LithaLoader } from '/node_modules/litha-coffee-loader/dist/index.js';
</script>
```

## Quick start

```js
import { LithaLoader } from 'litha-coffee-loader';

const loader = new LithaLoader({
  theme: 'litha',
  beverage: 'espresso',
  message: 'Préparation de votre café…',
  showMusea: true,
  animationSpeed: 1
});

loader.start();
loader.setProgress(25);
loader.setProgress(50);
loader.setProgress(75);
await loader.complete();   // full cup and ready message; resolves when the visitor closes the popup
loader.destroy();          // when you no longer need the instance
```

### Real progress from a download

```js
const loader = new LithaLoader().start();
const response = await fetch('/big-file.json');
const total = Number(response.headers.get('Content-Length'));
if (!total) loader.start({ indeterminate: true });   // the size is unknown, so do not invent a percentage

const reader = response.body.getReader();
let received = 0;
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  received += value.byteLength;
  if (total) loader.setProgress((received / total) * 100);
}
await loader.complete();
```

### A café with a drink menu

When there is nothing to load and the coffee is the point, show a menu. Brewing waits for the visitor's choice, and `brew()` pours the chosen drink over a fixed time:

```js
const cafe = new LithaLoader({ menu: ['espresso', 'creme', 'cappuccino', 'latte'] });
cafe.addEventListener('select', (e) => cafe.brew());   // e.detail.beverage is the choice
cafe.start();
```

The bubble asks « Que désirez-vous ? ». Once served, it says « Votre café crème est prêt ! ». Don't use `brew()` to stand in for loading progress.

### Unknown progress

```js
loader.start({ indeterminate: true });   // continuous brew, no number shown or announced
await doSomething();
await loader.complete();                 // the cup fills to the brim
```

Calling `setProgress()` during indeterminate mode switches to determinate mode, so you can start brewing before you know the total.

## API

### `new LithaLoader(options?)`

The constructor creates nothing in the page until `start()`. The instance is an `EventTarget`.

| Method | What it does |
| --- | --- |
| `start(options?)` | Shows the popup and starts brewing. On an open popup it merges the new options in place and never opens a second popup. Returns the instance. |
| `setProgress(value)` | Reports real progress from `0` to `100`. Values are clamped. Lower values are ignored, because coffee does not flow back up. Reaching 100 does not finish the loading; call `complete()` for that. |
| `setMessage(text)` | Replaces the status line under the bar until the coffee is ready. Pass `null` to return to the automatic messages. |
| `setBeverage(type)` | Switches the drink, even while the coffee pours. |
| `brew(ms?)` | Pours over a fixed time (by default 2.6–5.2 s depending on the drink), then serves. For a café moment, never for loading. Returns the `closed` promise. |
| `complete()` | Fills the cup, stops the stream, then shows the completion message and the close button. Returns a promise that resolves when the popup closes. |
| `stop()` | Hides the popup immediately, ready or not. The instance can `start()` again. |
| `destroy()` | Removes the element and releases timers, listeners and the audio context. The instance can no longer start. |

| Read-only property | Value |
| --- | --- |
| `state` | `'idle'`, `'loading'`, `'ready'` or `'destroyed'` |
| `progress` | The last reported progress, from 0 to 100 |
| `isIndeterminate` | `true` while brewing without a known progress |
| `element` | The `<litha-coffee-loader>` host while shown, otherwise `null` |
| `closed` | A promise for the current popup's closing |

| Event | `detail` |
| --- | --- |
| `start` | none |
| `progress` | `{ value }` |
| `select` | `{ beverage }`, when the visitor picks a drink from the menu |
| `ready` | none |
| `close` | `{ completed, reason }` where `reason` is `'visitor'`, `'auto'` or `'api'` |
| `destroy` | none |

### Options

| Option | Default | Purpose |
| --- | --- | --- |
| `beverage` | `'espresso'` | `'ristretto'`, `'espresso'`, `'long'` (café long), `'creme'` (café crème), `'cappuccino'` or `'latte'` (latte macchiato). Each has its own glass, colour and top layer |
| `menu` | `false` | `true` or a list of drinks shows a drink menu. Brewing waits for the choice (`select` event) |
| `theme` | `'litha'` | `'litha'` gives a cream panel. `'nuit'` gives a dark panel |
| `colors` | `{}` | `{ primary, secondary, accent, coffee, text }`, using any CSS colours |
| `message` | automatic | The status line. Same as `setMessage()` |
| `messages` | French | Every visible string. See below |
| `title` | `''` | Optional context line under the badge, for example « Ouverture du musée… » |
| `brand` / `tagline` | `'LITHA'` / `'Espresso'` | The badge and the machine plate |
| `showMusea` | `true` | Shows MUSEA, the holographic guide, with her speech bubble |
| `showMachine` | `true` | Shows the machine scene. Without it, the bubble and the progress remain |
| `animationSpeed` | `1` | Multiplies the speed of every animation. Values are clamped to 0.25–4 |
| `indeterminate` | `false` | Starts without a known progress |
| `dismissible` | `true` | Lets the visitor close the popup before the coffee is ready. Closing early never stops your loading |
| `autoCloseMs` | `null` | Closes the popup by itself this many milliseconds after it is ready |
| `sound` | `false` | Plays two short synthesised sounds, one at start and one when ready. No audio file is used |
| `reducedMotion` | `'auto'` | Follows `prefers-reduced-motion`. `true` or `false` forces it |
| `container` | `null` | Renders the loader inline inside this element instead of as a modal |

The default French `messages` are:

| Key | Text |
| --- | --- |
| `greeting` | « Une petite pause café ? » |
| `intro` | « Pendant que vos souvenirs se restaurent… » |
| `brewing` | « Préparation de votre café… » |
| `almost` (from 75 %) | « Votre café est presque prêt ! » |
| `ready` | « Votre café est prêt ! » |
| `readyDetail` | « Le musée vous attend. » |
| `thanksTitle` / `thanksText` | « Merci Litha ! » / « Bonne visite au musée ! » |
| `closeLabel` | « Déguster » |
| `closeAria` | « Fermer la pause café » |
| `progressLabel` | « Préparation du café » |
| `indeterminateText` | « Chargement en cours » |
| `menuTitle` / `menuHint` | « Que désirez-vous ? » / « Choisissez votre boisson, la machine Litha s’occupe du reste. » |
| `choose` | « Choisissez votre boisson… » |
| `readyNamed` | « Votre {drink} est prêt ! », used when the drink came from the menu |

### The animation sequence

| Progress | On screen |
| --- | --- |
| 0 % | The cup is empty, the machine is ready, there is no stream and the gauge is at rest |
| 1–49 % | The coffee pours from both spouts, the crema rises with the level and the first steam appears |
| 50–74 % | The cup is half full, the stream continues and the steam grows |
| 75–99 % | The cup is almost full, the steam is at its strongest and the message becomes « presque prêt » |
| `complete()` | The cup fills to the brim and the stream stops with a last drip. Sparkles appear, MUSEA waves and the close button takes focus |

The level glides between values with a CSS transition, so frequent small updates still look like one continuous pour.

### Styling

Every colour is a custom property on the host element:

```css
litha-coffee-loader {
  --lc-primary: #1f4a33;      /* machine and badge */
  --lc-surface: #fbf3e2;      /* panel */
  --lc-accent: #d9a845;       /* gold frame */
  --lc-coffee: #5a2d14;
  --lc-crema: #c98b4b;
  --lc-foam: #f7efdf;
  --lc-focus: #78f2eb;        /* keyboard focus ring */
}
```

The `panel`, `dialog`, `frame`, `scene` and `progress` parts can be styled with `::part()`.

## Compatibility helpers

The 0.1 API still works:

```js
import { openCoffeeLoader, withCoffee } from 'litha-coffee-loader';

const h = openCoffeeLoader({ drink: 'cappuccino' });
h.setProgress(0.4);          // a fraction from 0 to 1
await h.complete();

// The coffee brews without a percentage until the task reports progress through `report` (0 to 1).
const data = await withCoffee(() => fetch('/api/data').then((r) => r.json()), { autoCloseMs: 1200 });
```

## Develop

From this folder, or with `-w litha-coffee-loader` from the monorepo root:

```sh
npm run build        # TypeScript → dist/ (ES2020 modules and .d.ts)
npm test             # builds, then runs the component tests in a real browser
npm run demo         # opens demo/index.html with live controls
npm run pack:check   # lists exactly what would be published
```

The tests use Playwright and need a browser. Run `npx playwright install chromium` once, or use an installed one: `PLAYWRIGHT_CHANNEL=chrome npm test` (also `msedge`).

They cover initialisation, the drink menu and `brew()`, a cup for every drink, start and stop, progress and its bounds, indeterminate mode, completion, auto-close, destroy, multiple instances, accessible names, Escape and the `dismissible` option, reduced motion, `withCoffee`, and the absence of network requests.

## Publish

Ask the team lead first. « Litha Espresso » belongs to the challenge partner, so confirm with them before publishing under this name.

```sh
npm run pack:check
npm publish --access public
```

## Licence

MIT for the code and the original pixel art. The Litha Espresso name and identity belong to their owner.
