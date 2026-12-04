# Comfort module · profiles and the Roue du Confort

Owner: R6 with R3 (accessibility). Used by the casino module's « Roue du Confort » table and by every plaque.

A comfort profile changes how the whole museum looks and reads until the visitor turns it off. It can be picked directly or landed by the Roue du Confort, a free wheel in the Salon des Probabilités (key A). No profile is ever paid for with tokens.

| Profile | What changes |
| --- | --- |
| Contraste élevé | The museum's high-contrast palette, plus a thicker focus ring |
| Lecture dys | Atkinson Hyperlegible or OpenDyslexic (self-hosted, OFL); letter, word and line spacing; plaques as bullet points |
| Facile à lire | Plaques rewritten in short, simple sentences (« Facile à lire et à comprendre ») |
| Écoute d’abord | A narration script per plaque, read by the device's own French voice on « Écouter » |
| Zen | Reduced effects and flashes, no CSS motion, secondary chrome steps back, plaques as bullet points |
| Grand texte | Text at 150 % (never shrinks text the visitor already enlarged) |

## How the AI fits in

- `POST /api/adapt { exhibitId, mode }` (`server/musea-adapt.ts`). The server reads the plaque itself and asks `openrouter/free` for JSON lines. The browser never sends text, so the endpoint cannot be used as a general model.
- `checkGrounding` (`packages/shared/src/adapt.ts`) accepts a rewrite only within the plaque's limits:
  - every line within the size limits;
  - no number that the plaque does not contain (number words count);
  - no links or markup;
  - at least 70 % of the content words come from the plaque (60 % for FALC).

  The server applies it, and the browser applies it again.
- Otherwise the browser builds the local version from the plaque's own sentences and labels it « Version locale · IA hors ligne ». The original text always stays one click away.

## How the wheel leans

`wheel.ts` (pure, tested). Every profile starts at weight 1. Signals measured in the browser only (`behaviour.ts`) multiply the weight of the profile that should help:

| Signal | Favours | Factor |
| --- | --- | --- |
| Fast back-and-forth pointer movement | Zen | ×(1 + 3 × strength) |
| Reduced-motion request from the system | Zen | ×2.5 |
| Pinch zoom, browser zoom or large text | Grand texte | ×(1 + 3 × strength) |
| The same zoom signal | Contraste élevé | ×(1 + strength) |
| More-contrast or forced-colours request from the system | Contraste élevé | ×3 |
| Keyboard-only navigation | Contraste élevé | ×1.8 |
| The same keyboard signal | Écoute d’abord | ×1.5 |
| Long stays on plaques | Facile à lire | ×(1 + 2 × strength) |
| The same long-stay signal | Lecture dys | ×(1 + strength) |
| Plaques closed in under 4 s | Facile à lire, Écoute d’abord | ×(1 + strength) |
| The active profile | That profile | ×0.5 |

- Each slice is drawn as wide as its probability, so the wheel shows the true chances.
- The draw uses `crypto.getRandomValues`.
- The table lists every nudge with its reason in French.
- Nothing is stored or sent.

## Files

`presets.ts`, `state.ts` (apply and restore settings, undoing only what the profile itself changed), `behaviour.ts`, `wheel.ts`, `api.ts`, `speech.ts`, `ComfortText.tsx`, `Comfort.tsx` (document attributes, badge), `comfort.css`.

Tests:
- `tests/comfort.test.ts`;
- `tests/adapt.test.ts`;
- `tests/comfort.spec.ts`, which mocks `/api/adapt` with a grounded answer and an invented one.
