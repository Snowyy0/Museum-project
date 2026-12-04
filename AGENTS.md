# MUSEA 2046 · Team and agent guide

Build a French-language museum of humanity’s imagined successes between 2006 and 2046. The visitor has just returned to 2026. Reading a plaque and choosing to restore it brings one fading memory back. The first playable slice should take a visitor from the lobby to that moment and back again.

## Start here

| When you are working on… | Read |
| --- | --- |
| Any change | [Project rules](rules.md) |
| Scope, journeys, partner challenges and acceptance | [Product requirements](docs/PRD.md) · [Interactive visitor journey](docs/museum-visit.html) |
| API, data, integrations and deployment | [Architecture](docs/ARCHITECTURE.md) · [Interactive diagram](docs/museum-architecture.html) |
| Lobby, exhibits, dialogue and accessibility | [Design system and reference scene](docs/DESIGN_SYSTEM.md) |
| TypeScript, contracts, validation and review | [Code style](docs/CODE_STYLE.md) |

The [national subject](sujet2026.pdf) offers three choices. This project takes the museum option. The five partner challenges and the working timetable below come from the supplied team brief. R1 verifies the partner rules, registration and submission details before claiming acceptance. The English labels in the reference image are art direction. Write visitor copy in French and engineering documentation in English.

## Ownership

| Role | Owns | Coordinate with |
| --- | --- | --- |
| R1 · Team lead | Scope, registrations, cuts, jury uploads and pitch | All owners at integration and freeze |
| R2 · Architecture and operations | API, MCP, data access, deployment and recovery | R3 for web contracts, R5 for data handling |
| R3 · Frontend lead | Shell, routes, tokens, accessible controls and gallery layout | R4 before changing platform markup, R7 on guide placement |
| R4 · Game | Pingu game on the gallery’s own HTML | R3 on stable platform elements and focus restoration |
| R5 · Compliance | Measurement, share links, legal pages, storage register and jury PDF | Each owner before a new request or stored value |
| R6 · Casino and AI | Mémoire tokens, Roulette du Temps, cards and curator | R2 for atomic writes and model calls |
| R7 · Mascot and UX | Original guide, contextual French dialogue and silence control | R3 for the shell, R8 for narrative voice |
| R8 · Content and QA | Exhibit catalogue, integration tests, README and demo evidence | R2 on schema, R3 on readable presentation |

## Integration through the night

T0 is 16:39 on 3 December. The team's 12-hour plan ends at 04:39 on 4 December. The event window in the team brief extends to 08:01.

| Target | Evidence at handoff |
| --- | --- |
| T+0:45 | R1 checks registration for all five défis. R2/R3 agree exhibit, API and design contracts with the affected owners. |
| T+2 | Open one public HTTPS lobby and one plaque on desktop and mobile. |
| T+6 | A second teammate restores an exhibit through a decade wing and sees the same state in a tour. |
| T+9 · feature freeze | Integrate challenge features, finish content and run the first browser-network audit. |
| T+11 · hard freeze | Finish accessibility and mobile checks, repeat the network audit and finalize the short jury PDF. |
| T+12 | Smoke-test the submitted URL, perform the witness visit and record submission evidence per défi. |

Work on short-lived `role/short-topic` branches. Aim for a small PR at least every two hours. Agree shared-file changes with the owner before editing. Squash to a buildable `main`. Use commit messages such as `feat(gallery): restore an exhibit`.

Cut in this order if time slips: optional « Vrai ou Bluff ? », card collection depth, extra exhibits or rooms, then decorative polish. Preserve the accessible core visit, a working public deployment and mandatory privacy-challenge deliverables.

## Handoff

Report the files changed, the check actually run and the affected role. A challenge is ready for submission when another teammate has tested it at the live URL, storage and network behavior match the notice, and R1 has confirmed the required jury material. R1 still needs the official AI rules, registration cutoff, mascot judging details and exact upload destinations. R2 and R5 need verified hosting and provider details before publication.

## MUSEA agent behavior

Visitor-facing assistants speak concise French and stay within MUSEA 2046, its visitor controls, its catalogue and its fictional rewards. Label imagined events as fiction. Never invent an exhibit, historical fact, source or external link. MUSEA’s guide uses scripted context. The optional model curator selects one allowed exhibit ID and the server writes the visitor-facing answer from catalogue data. Keep credentials server-side. Send only approved public catalogue data and allowlisted interest tags to the model.
