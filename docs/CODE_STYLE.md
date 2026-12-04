# MUSEA 2046 · Code style

Use strict TypeScript across the planned Vite/React app, Fastify server and MCP adapter. Write identifiers, comments and commit summaries in English. Write visitor-facing labels, errors, alternative text and announcements in French.

## Naming and placement

| Item | Convention and example |
| --- | --- |
| Component | PascalCase file and export, e.g. `ExhibitPlaque.tsx`. Keep the plaque usable independently of the scenery. |
| Function or value | camelCase, e.g. `restoreExhibit`, `exhibitId`. Use explicit domain names where UI state and stored state differ. |
| Database and MCP | snake_case table/column and tool names, e.g. `visit_id`, `search_exhibits`. Keep public exhibit IDs stable. |
| Styles and game hooks | Use project CSS variables such as `--color-focus`. Reserve `data-platform` for geometry the game reads. |
| Shared contracts | Store exhibit and response schemas in `packages/shared`. Both HTTP and MCP validate incoming data. The frontend imports public types and never imports database or model clients. |

## Domain and UI rules

- Use `unknown` at trust boundaries and narrow with the shared schema. An exceptional `any` needs a comment explaining what guarantees the actual shape.
- Keep the year-to-wing rule in one place. In review, check 2015/2016, 2025/2026, 2035/2036, both endpoints, and an out-of-range year.
- Put reward logic in the server operation. HTTP and MCP adapters handle transport, validation and authorization. Components render the returned state.
- Reuse native links, buttons and labelled selects. Cards expose their plaque link. Make decorative sprites transparent to assistive technology. Announce the result of a restoration once.
- Model loading, empty, success and failure explicitly. Keep an already loaded plaque visible during a retry. The guide and game must each return focus to the originating control when closed.
- Use a single catalogue ID in a card, an exhibit URL and a tour stop. Store a tour’s stop order explicitly so editing the catalogue order cannot alter the route.

## Errors, logs and dependencies

Return predictable errors such as `{"error":{"code":"INSUFFICIENT_TOKENS"}}`. Map the code to French action text in the browser. Use 400 for invalid input, 401/403 for missing authority or an invalid action scope, 404 for an unknown public exhibit and 409 for a conflicting operation. Handle intentional replay as success.

Log operation names and outcomes at info, recoverable provider failures at warn, and unexpected failures at error. Keep cookies, authorization headers, raw model prompts and personal data out of logs. The server owns model credentials. Keep local configuration out of version control and document variable names with inert examples.

Use the existing platform or an installed dependency before adding another. R2 reviews any new runtime or network dependency with the affected owner. Commit the chosen package manager’s lockfile with manifest changes. Ship fonts, art and game assets locally with provenance.

## Review and verified commands

The app skeleton uses npm workspaces (`apps/web`, `packages/shared`, `packages/litha-coffee-loader`). Commands verified on Node 22:

| Command (repo root) | What it proves |
| --- | --- |
| `npm install` | Installs every workspace from the committed lockfile, then builds the loader package (`prepare`) so a fresh clone runs straight away |
| `npm run dev` | Vite dev server on port 8080 with SPA routes such as `/objets/banc-des-graines` |
| `npm run typecheck` | Builds the loader package, then strict TypeScript across web, shared and the loader |
| `npm run check:content` | Validates `content/*.json` and the wing boundaries 2005/2006, 2015/2016, 2025/2026, 2035/2036, 2046/2047 |
| `npm run build` | Builds the loader package, type-checks and bundles the web app into `apps/web/dist` |

No formatter, lint or automated browser suite is committed yet. R2 owns adding them. Use the [architecture contracts](ARCHITECTURE.md) and the [journey checks](PRD.md) to decide what each change must prove.

For a restoration change, test a retry after a lost response and two concurrent writes for one exhibit. For a layout change, test a narrow viewport, 200% text zoom, keyboard focus and the game’s platform geometry. For any new data flow, compare the browser’s observed network and storage activity with the register before merge.
