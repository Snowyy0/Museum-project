# MUSEA 2046 · Proposed architecture

[Explore the component diagram](museum-architecture.html) · [Editable Archify source](museum.architecture.json) · [Product journeys](PRD.md)

The website and MCP client must agree on what an exhibit is, which visit owns a change, and whether a memory has already been restored. Both enter through a small server-side data layer. This is a build proposal. The project folder currently contains the subject and the design package.

## Runtime and ownership

| Boundary | Proposed technology and responsibility | Constraint |
| --- | --- | --- |
| Visitor browser · R3 | Vite, React, strict TypeScript and plain CSS. Render the semantic gallery, controls, guide and optional DOM platform game. | One HTTPS origin serves the app, local assets and API. The visitor can browse without a login. |
| Application server · R2 | Node.js and Fastify serve built assets and validate API requests. Domain functions own restoration, spins, visit items and read-only catalogue queries. | The browser cannot set the balance or choose the visit owner. Secrets stay on the server. |
| Persistent data · R2/R8 | SQLite with better-sqlite3 on one persistent volume. JSON catalogue entries are validated and loaded by stable ID. | One app instance for the overnight build. Preserve visitor records when the catalogue is reloaded. |
| MCP adapter · R2 | Official TypeScript SDK under `apps/mcp`, mounted on the same service. Calls the same domain operations. | Public catalogue reads and visit-scoped writes have separate permissions. Online HTTP is a delivery target. |
| Curator · R6 | Server selects eligible exhibits, sends approved IDs and tags to the chosen model and checks the recommended ID. | No personal data, visit secret or free-form visitor transcript in a prompt. On timeout or invalid output, select locally and label the fallback. |
| Hosting and access · R2/R5 | One EU-hosted container behind HTTPS, public gallery, restricted stats and a separately scoped MCP credential for private visits. | Provider, physical region, retention and backups still require verification. Declare each active processor before enabling its flow. |

## One exhibit, several entrances

`content/exhibits.json` is the editorial source. Each entry has `id`, French `title`, `room`, integer `year`, `summary`, `longText`, local `image` path, `tags` and optional `credits`. The shared schema accepts the seven room keys `vivant`, `climat`, `esprit`, `cosmos`, `societe`, `hasards`, `temporaire`. Validate unique IDs, years 2006–2046, image paths and all referenced tour stops at import. Serve the fiction label on every plaque.

Derive the wing from its inclusive year range in the [PRD](PRD.md). A tour stores ordered IDs, a collection stores a selection of IDs, and a year terminal filters the catalogue. All three link to the same public URL, e.g. `/objets/banc-des-graines`.

## Proposed HTTP interfaces

| Method and path | Input and successful response | Failure or retry |
| --- | --- | --- |
| GET `/api/exhibits` and `/api/exhibits/:id` | Optional validated year/room filter for the list. Return summaries or one complete public plaque. | Empty list is a success. Unknown ID returns 404. |
| GET `/api/visit` | Resolve this browser’s visit. Return restored IDs, balance, cards and saved items. A new visitor sees empty state. | Permit read-only browsing when visit storage is unavailable. |
| PUT `/api/visit/restorations/:id` | Resolve or create the requesting visitor’s anonymous visit. Return restored state and server balance. | Repeated or concurrent requests for the same visit/exhibit earn one token in total. |
| POST `/api/visit/spins` | Require an existing visit, a client-generated operation ID, the chips as `bets: [{ key, stake }]` and the Croupier's `pockets` (37 exhibit IDs, index = number). Rebuild every bet from its layout key, draw 0–36 uniformly, debit the stakes, pay at French odds, keep simple chances « en prison » after a zero, and record the card for the winning number. Return `number`, the card, `duplicate`, `jackpot`, `balance` and `prison`. | Reuse the ID when retrying. A recorded spin returns its original result. Unknown keys or stakes outside 1–50 return 400; invalid pockets fall back to an even deal of the 36 numbers. Stakes above the balance return 409 with a route back to restoration. |
| POST `/api/visit/bluffs` (proposed) | « Vrai ou Bluff ? »: settle a 1-token stake for a round ID. The server should deal the round and keep its truth until the answer. | A round ID settles once. Without a stake the round is played for honour. |
| POST `/api/adapt` | Roue du Confort: receive an existing exhibit ID and a mode (`puces`, `falc`, `audio`). Read the plaque from the catalogue, ask the model for a rewrite, and keep it only if it passes the grounding check (`packages/shared/src/adapt.ts`: bounded lines, no number absent from the plaque, mostly the plaque's words). Return `lines` and `source: 'model'`. | Unknown mode or extra fields return 400, an unknown ID returns 404. A missing key, a provider failure or an ungrounded answer returns 503; the browser then shows its labelled local version. The browser never sends text. |
| POST `/api/curator` | Receive allowlisted topic tags, select unvisited candidates server-side and return an exhibit ID, French reason and source (`model` or `local`). | Unknown/unavailable model result uses the local selector. If every exhibit is restored, offer a revisit. |
| POST `/api/receptionist` | MUSEA interactive receptionist: receive a bounded French question, short in-memory history and anonymous visit context. Ground the reply in the catalogue, validate every exhibit/wing/route/command action (`packages/shared/src/receptionist.ts`), and return `{ reply, mood, actions, suggestions, source: 'model' }`. | Missing key, timeout or invalid model JSON returns 503; the browser seamlessly switches to its labelled local receptionist engine (`apps/web/src/receptionist/local.ts`). |
| POST `/api/audience/view` | R5’s proposed consent-based counter receives a public plaque ID for an opted-in view. Increment a day/plaque aggregate. | Gate on the recorded choice, ignore unrecognized IDs and send no visitor or model data to stats. Refusal or withdrawal stops new measurement. |

Use an opaque, server-issued session cookie for visit-changing actions. Scope it to this origin with HttpOnly, Secure and SameSite protections. Check the origin of browser writes and the scope of MCP writes. Register the visit cookie and any saved preferences with R5 before implementation. Anonymous access to public exhibits and a private token balance serve different purposes.

## What happens when a visitor restores a memory

1. The plaque sends its existing ID. The API resolves the visit from its credential and verifies the exhibit.
2. Inside one SQLite transaction, insert a restoration keyed by `(visit_id, exhibit_id)`. Credit one token only if the insert is new. Read the resulting balance before responding.
3. The browser announces « Souvenir restauré. Un jeton Mémoire gagné. » only for a new award. A retry refreshes the existing state. The exhibit remains readable if the write fails.
4. The roulette command uses a unique `(visit_id, operation_id)` record. Check for a recorded result before testing the balance. Debit the stakes, credit the winnings and save the chosen exhibit/card together. A lost response or double tap can then reuse the same result. The client code lives in `apps/web/src/casino` (see its README); its in-memory stand-in applies these rules on a static host.

## MCP and jury access

| Tool | Contract |
| --- | --- |
| `search_exhibits` | Search public text and validate year/room filters. Return public IDs and titles. |
| `get_exhibit` | Resolve one public ID to the same French plaque available on the website. |
| `plan_visit` | Select a bounded ordered list of existing exhibits for a theme. Previewing a plan is read-only. |
| `add_to_my_visit` | Preview the addition for a paired visit. Confirm the specific exhibit using a short-lived server-issued proof bound to that visit and action. Save once and return the visit’s updated list. |

Proposed pairing begins in the visitor’s own museum session. They explicitly create a short-lived credential limited to their visit and enter it into their chosen MCP client. The server derives ownership from that credential. Never accept a caller-supplied visit ID as proof. Treat all exhibit text and model output as data. R2 documents the real URL, transport and connection steps after deployment. R5 issues the jury a separate read-only aggregate view with no access to visit records.

## Target repository layout

| Path | Responsibility |
| --- | --- |
| `apps/web` | Gallery, routed plaques, list view, game, guide and CSS tokens in `src/styles/tokens.css` |
| `apps/api` | Fastify entry point, visit operations, audience counter, model adapter and SQLite access |
| `apps/mcp` | MCP schemas, authorization and delivery of shared operations to clients |
| `packages/shared` | Exhibit schema, room/year rules and public response types used by both sides |
| `content` | Reviewed exhibits, tour IDs, collection selections, localized mascot messages and credits |
| `docs` | Design package and future implementation records, including storage/processing registers and demo notes |

## Operations and decisions outstanding

R2’s target is an automatic deployment from a passing `main` build. Seed content by ID and run schema migrations against a backed-up persistent volume. Smoke-test a direct plaque link, restoration replay and the read-only stats boundary. Roll back to the last known compatible build if the check fails. Restore a tested backup before reverting an incompatible schema. Keep logs to operation, status and diagnostic ID, with secrets, visit identifiers and prompt text redacted.

R2 chooses the host and tests persistence across a restart. R5 confirms storage durations, real log behavior and stats access. R6 selects a model only after the team checks the partner AI rules and processor details. An unavailable model leaves the tour playable. The AI-specific jury demonstration still needs an actual model response.

## Archify delivery receipts

Both diagrams passed all nine showcase checks with zero errors and warnings after two layout corrections each. Chrome measured each at 1440×900, 1600×1000, 1920×1080 and 2048×1320 with no horizontal or vertical page overflow. A separate visual inspection of the light and dark screenshots found legible nodes, unobstructed connections and visible controls.

| Diagram | Source bytes · SHA-256 | Delivered HTML bytes · SHA-256 | Browser measurements |
| --- | --- | --- | --- |
| [System architecture](museum-architecture.html) | 3,226 · `d97aba0f1bf7506f32b6afccbbc41a356e8a0ea95be3fbb858d90e6d000282cc` | 706,497 · `a54badfcb9fdaf9da0a5dfdf0304f887b90442d24a2f4f1cc960c1307381d691` | [Architecture receipt](museum-architecture.visual-check.json) |
| [Visitor workflow](museum-visit.html) | 3,211 · `8fad1217a7cd7f02735e5b249adb6d0c8059bfd24f191fd600dc81c4ea0d4227` | 708,281 · `e5ff2a40b5c0daaff5d2f8e6c84bf1bcf630290897c1217e2a1372047869cef5` | [Workflow receipt](museum-visit.visual-check.json) |
