# litha-coffee-loader

A loading indicator shaped like a Litha Espresso machine, for the Nuit de l'Info 2026 « Litha Coffee Loading » challenge. It opens as a modal popup. The glass fills at the pace of the **real** progress you report, and once loading finishes the coffee is ready and the popup can be closed.

- A web component with no dependencies. It works in React, Vue, Svelte or plain HTML.
- It is accessible: a native `<dialog>` with a labelled `progressbar`, focus restoration, and a "ready" announcement. Escape only works once the coffee is ready.
- It respects `prefers-reduced-motion`, so the steam, the pour and the beans don't move.
- It makes no network requests, stores nothing in the browser and loads no fonts.

## Installation

```sh
npm install litha-coffee-loader
```

## Usage

```js
import { openCoffeeLoader, withCoffee } from 'litha-coffee-loader';

// 1. Manual control
const loader = openCoffeeLoader({ title: 'Chargement du musée', drink: 'cappuccino' });
loader.setProgress(0.4);          // 0 → 1, never goes backwards
await loader.complete();          // resolves once the visitor has closed the popup

// 2. Wrap a promise
const data = await withCoffee(async (report) => {
  report(0.5);
  return fetch('/api/data').then((r) => r.json());
}, { autoCloseMs: 1500 });
```

| Option | Default | Purpose |
| --- | --- | --- |
| `title` | `Litha Coffee Loading…` | Popup heading |
| `message` / `readyMessage` | « Faites couler le café… » / « Votre café est prêt. » | Text during loading and once loading is done |
| `drink` | `espresso` | `espresso`, `long` or `cappuccino`. The visitor can change it while the coffee pours |
| `closeLabel` | `Déguster` | Label of the close button |
| `autoCloseMs` | `null` | Closes automatically after this delay (ms) once the coffee is ready |
| `minFillMs` | `1200` | Shortest time to fill the glass, so the pour reads as animation. Ignored under reduced motion |
| `brand`, `showDrinks`, `reducedMotion` | `LITHA`, `true`, `'auto'` | Branding, drink selector, animations |

Colours can be changed with CSS custom properties on `litha-coffee-loader`: `--litha-primary`, `--litha-coffee`, `--litha-crema`, `--litha-foam`, `--litha-surface`, `--litha-text`, `--litha-accent`, `--litha-focus`. The `dialog` and `panel` parts can be styled with `::part()`.

Events: `litha-ready` fires when the coffee is ready, `litha-close` when the popup closes.

## Publishing

```sh
npm run build && npm publish --access public
```

The name « Litha Espresso » belongs to the challenge's partner. Confirm with them before publishing under that name.
