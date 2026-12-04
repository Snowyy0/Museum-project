# @musea/web

The visitor app: a React shell (header, plaques, guide, list view, settings) around a Phaser 4 isometric museum. It started from [phaserjs/template-react-ts](https://github.com/phaserjs/template-react-ts) (MIT). The template's `log.js` was removed because it contacts a third-party server during dev and build.

- `src/game/`: scenes (`Boot`, `Lobby`, `Wing`, `Roulette`) and original procedural pixel art (`art/`). There are no image assets.
- `src/places.ts`: every interactive spot in the scenery, rendered again below the stage as an ordinary link or button.
- `src/api/visitApi.ts`: **stand-in** for R2's visit API (restoration, spins). It applies the contract rules in memory, with no storage.
- `src/api/curatorApi.ts`: calls `POST /api/curator`, then falls back to a labelled local selection.
- `src/guide.ts` + `content/guide.fr.json`: MUSEA's contextual messages.

The game reads the keyboard only while the stage has focus. Use arrows / ZQSD / WASD to walk, E / Entrée / Espace to interact, 1–4 to pick a door, Échap or P for pause, H for the hall, L for the list view, G for the guide, M for sound, and K or ? for help.
