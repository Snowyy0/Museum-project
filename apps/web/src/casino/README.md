# Casino module · Roulette du Temps

Owner: R6. Challenge: « All in sur l’expérience utilisateur » (docs/PRD.md, line 3 of the challenge table).

A real single-zero French roulette in the Salon des Probabilités, with Le Croupier, an AI that learns what the visitor likes, and « Vrai ou Bluff ? ». A second table, the Roue du Confort, is a free wheel of accessibility profiles (`src/comfort`, see its README). Mémoire tokens are fiction: they are earned by restoring memories, cannot be bought, sold or exchanged, and the wheel never changes the odds.

## What the rest of the app uses

The module has two entry points so the game engine stays out of HTML-only pages.

| Entry | Exports | Imported by |
| --- | --- | --- |
| `casino/index.ts` (no Phaser) | `CasinoPanel`, `CasinoKeys`, `spinRoulette`, `useCasinoReading`, `casinoSignal` | `App.tsx`, `components/KeysHelp.tsx` |
| `casino/stage.ts` (Phaser) | `CasinoScene` (scene key `Roulette`), `CASINO_ART_STEPS` | `game/main.ts`, `game/scenes/Boot.ts` |

Other touch points outside the folder:

- The museum store keeps the server-owned visit (balance, cards) and the curator's `boostWing`.
- `api/visitApi.ts` exports its request helpers and ordered queue.
- `sfx.ts` exports `tone`.
- `game/scenes/MuseumScene.ts` exposes `keysFromControls`, `commandFor` and `handlesKey`.
- `game/density.ts` sets the 2× stage.

Nothing outside `casino/` knows about bets, pockets or bluffs.

## Files

| File | Role |
| --- | --- |
| `rules/roulette.ts` | Wheel order, colours, French layout, inside and outside bets, payouts, « en prison », `betFromKey`, crypto draw. Pure. |
| `rules/croupier.ts`, `rules/beta.ts` | Beta-Bernoulli taste model. The pocket map gives each memory numbers in proportion to `exp(12 × (interest − 0.5))`. Bet advice uses the true odds. Pure. |
| `rules/bluff.ts` | « Vrai ou Bluff ? »: claims from the catalogue, bluffs half of the time, and adaptive difficulty that targets 65 % success. Pure. |
| `state.ts` | Casino store: chips laid out (not yet debited), prisoners, history, beliefs, bluff table. Croupier signals from plaque reading and restorations. |
| `api.ts` | `POST /api/visit/spins` and `/api/visit/bluffs` on the visit API's transport, plus an in-memory stand-in with the same rules (docs/ARCHITECTURE.md). |
| `spin.ts` | Spin flow. A one-token quick bet when the layout is empty. Waits for the scene, with a 20 s safety net, before showing the result. A failed spin is retried with the same operation ID. |
| `actions.ts` | Lay, remove, clear and repeat chips; deal and answer bluffs. |
| `bus.ts` | Typed events between the HTML table and the scene. |
| `feedbackEvents.ts`, `feel.ts`, `sound.ts` | Game-feel tiers (small, medium, large): trauma shake, hit-stop, at most 3 flashes per second, number pops, and synthesized sounds that stay silent until sound is on. |
| `art.ts` | Original pixel art at 2× density: bowl, 37-pocket rotor, ball, Croupier hologram, salon, chips, card back, and the lobby's mini wheel (`wheel`). |
| `CasinoScene.ts` | The scene. The rotor turns clockwise and the ball travels counter-clockwise. The ball's path is computed backwards from the pocket the server drew. Then the announcement, chips raked and paid, the card reveal, the bluff card and the history board. |
| `ui/CasinoPanel.tsx`, `ui/casino.css`, `ui/CasinoKeys.tsx` | The HTML tables in two tabs: « Roulette du Temps » and « Roue du Confort ». Every action of the scene is a button or a link (the walk stays optional). |
| `ui/ComfortTable.tsx`, `comfortSpin.ts` | The Roue du Confort. The SVG wheel has slices as wide as their chance. The table shows the reasons for each nudge, a direct picker, the font choice and a live preview of a rewritten plaque. The free spin uses key A; the scene's mini-wheel turns with it. |

## Rules the module keeps

- **Authority:** the server draws the number, rebuilds each bet from its key, debits the stakes and records the result under the operation ID. A retry replays the recorded result. The browser only lays chips out.
- **Keys:** keys work while the stage, the page body or any non-control element has focus. The casino also takes its letter keys from page buttons. Space, the arrow keys and Page Up/Down never scroll the page while the scene owns the keyboard. Text fields and dialogs keep their keys.
- **Reduced effects:** reduced effects shorten the spin to 0.7 s and replace motion and flashes with persistent labels. « Réduire les flashs » and the shake strength from the settings apply.
- **French copy:** visitor text is French, and every card links to its plaque with the « Souvenir imaginé » label.

## Tests

- `tests/casinoRules.test.ts`: wheel, layout, payouts, house edge, prison, bet keys, Croupier, bluff.
- `tests/casinoApi.test.ts`: stakes at launch, replay, forged bets, prison, quick bet, HTTP contract.
- `tests/museum.spec.ts`: the roulette flow end to end.
