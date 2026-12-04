# @musea/web

The visitor app: a React shell (header, plaques, guide, list view, settings) around a Phaser 4 isometric museum. It started from [phaserjs/template-react-ts](https://github.com/phaserjs/template-react-ts) (MIT). The template's `log.js` was removed because it contacts a third-party server during dev and build.

- `src/game/`: scenes (`Boot`, `Lobby`, `Wing`, `Roulette`) and original procedural pixel art (`art/`). Plaques and cards use authored local images when supplied and draw procedural artwork directly in the browser otherwise.
- `src/places.ts`: every interactive spot in the scenery, rendered alongside the stage as an ordinary link or button.
- `src/api/visitApi.ts`: same-origin visit transport with a standalone in-memory implementation.
- `src/api/curatorApi.ts`: calls `POST /api/curator`, then falls back to a labelled local selection.
- `src/guide.ts` + `content/guide.fr.json`: MUSEA's contextual messages.

The game reads the keyboard only while the stage has focus. Use arrows / ZQSD / WASD to walk, E / Entrée / Espace to interact, 1–4 to pick a door, Échap or P for pause, H for the hall, L for the list view, G for the guide, M for sound, and K or ? for help.

## Run and verify

From the repository root, run `npm ci`, then `npm run dev`. Run `npm run lint`, `npm run typecheck`, `npm run check:content` and `npm test` for the static and unit checks. For browser tests, run `npx playwright install chromium`, `npm run build` and `npm run test:e2e`. Set `PLAYWRIGHT_CHANNEL=msedge` to use installed Microsoft Edge, or `PLAYWRIGHT_PORT` to move the preview and fixture servers off ports 4380 and 4381.

## R4 platform geometry

Read visible `[data-platform]` elements with `getClientRects().length > 0` and measure their current `getBoundingClientRect()` after navigation, scrolling, resizing or a filter change. Values identify the header, standalone panels, the place sign, place buttons, exhibit list items and card tiles. The places panel publishes its sign and controls individually to avoid overlapping geometry. Suspend the overlay while a modal is open.

## R2 and R5 visit integration

The browser reads `GET /api/visit` on startup. Successful JSON carries `restored`, `balance` and `cards` (each card carries `exhibitId`, `rarity` and `operationId`). Restoration returns `restored`, `balance` and `newlyAwarded`. Spin requests carry `operationId` and an optional `boostWing`. Spin responses also carry `segment`, `duplicate` and `balance`. Retries reuse the existing operation ID.

Set `VITE_USE_MOCK_API=true` to run a standalone demo with no visit requests. By default a missing API or the static site's HTML fallback selects the in-memory transport. Set `VITE_USE_MOCK_API=false` to require the server. A network or server error keeps plaques readable and writes retryable.

The audience hook is off by default. R5 can wire an explicit choice to `store.set({ audienceConsent })` before enabling `VITE_ENABLE_AUDIENCE=true`. An eligible plaque view then sends only the public exhibit ID to the same-origin endpoint and omits credentials.
