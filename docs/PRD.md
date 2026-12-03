# MUSEA 2046 · Product requirements

**Decision owner:** R1, team lead. **Status:** proposed build specification for the museum option of the [national subject](../sujet2026.pdf). The partner criteria below reflect the supplied team brief and await R1’s check against each jury’s instructions.

## The visit

[Trace the visitor journey](museum-visit.html) · [Edit the Archify workflow](visit.workflow.json)

A visitor returning from 2046 remembers the warm light of a museum but is losing the details. Four arched doors in its lobby open onto four periods. Behind each door, people and their inventions have a story. A visitor can restore a memory, follow its theme into another decade and leave with a collection they can revisit. The museum should make sense to a first-time visitor, a keyboard or screen-reader user, and a jury member opening a single shared plaque.

## What to build first

Deliver a French lobby, four reachable wings, an accessible list view, one cross-decade tour and a working restoration loop. Start with one authored exhibit in each wing and expand towards the team target of about 30 entries. Build the challenge features on that loop. Open exploration, reading and returning to the lobby are always free. A timer never locks content.

| Wing | French door inscription | Curatorial question |
| --- | --- | --- |
| 2006–2015 | Le monde connecté | What became possible when people started making things together across distance? |
| 2016–2025 | La décennie de l’accélération | Who benefited when a discovery reached everyday life? |
| 2026–2035 | Humains et nouvelles frontières | Which imagined tools might help people care for each other and their surroundings? |
| 2036–2046 | Vers de nouveaux horizons | What might a later generation choose to preserve? |

Across the wings, each exhibit belongs to one thematic room: **Vivant & Santé**, **Climat & Énergie**, **Esprit & IA**, **Cosmos & Explorations**, **Société & Solidarités**, **Galerie des Hasards heureux** or **Exposition temporaire**. A tour is an ordered set of existing exhibits. A collection is a selection to browse in any order. Each year belongs to one inclusive range, including 2046.

## Visitor journeys and acceptance

| ID | Entry and action | Observable result and recovery |
| --- | --- | --- |
| V1 · Explore | From the lobby, choose 2026–2035. Use the year terminal to select 2032, then open a glass case or its list entry. | Both paths open the same named plaque with its year, room, story and « Souvenir imaginé » label. An empty year offers « Voir toute l’aile ». Back restores the wing and focus. |
| V2 · Restore | On an unrestored plaque, choose « Restaurer ce souvenir ». Reopen it through a tour. | The first success earns one token and advances the restored count once. A second press, reload or retried request yields the existing result. On network failure, keep the story readable and offer « Réessayer ». |
| V3 · Follow a tour | Choose « Commencer la visite », read the first stop, then open « Étape suivante ». | Each stop links to its ordinary plaque. Show position, return to the tour and exit to the lobby. Progress uses real catalogue or tour totals. |
| V4 · Visit quietly | Reach the list from the skip link, silence the guide, reduce effects, then open and restore a plaque by keyboard. | Equivalent navigation and feedback with text at 200%. Fading affects artwork only. The guide stays silent until re-enabled. |
| V5 · Share a discovery | Open a plaque directly, then activate a network share link. | The link shares the public exhibit URL. The recipient sees its fiction label. A visitor’s token balance, session and visit identifiers never enter the shared URL. |

**Example plaque, fictional in every year.** « Le banc des graines » · 2032 · Climat & Énergie. « Chaque printemps, les voisins de Salma se retrouvent sur ce banc pour échanger les graines qui ont survécu à l’été. Cette année, une variété de tomate est revenue après trois récoltes manquées. » Its memory card and tour stop both reference `banc-des-graines`.

## Five partner challenges in the museum

| Défi and owner | Visitor-facing integration | Jury acceptance from the team brief |
| --- | --- | --- |
| 1 · Le pingouin prend la page ! · R4 | Pingu escapes a display case in the open gallery. Existing cards, paragraphs and signs become physical obstacles. | Toggle the game, demonstrate a collision with an actual HTML element and quit back to the initiating control. Include the partner mascot with approved artwork. |
| 2 · Conforme by design · R5 | Two plain social share links per plaque, an audience-measurement choice, and legal/privacy pages reflecting the running site. | Visit the designated witness plaque after opting in and confirm its aggregate changes through read-only stats. Test refusal separately. Deliver a PDF of at most four pages with URL, stats access, processing register and justified choices. |
| 3 · All in sur l’expérience utilisateur · R6 | Earn tokens by restoring, spend one on Roulette du Temps to reveal a surprise exhibit/card. The AI curator suggests an unvisited exhibit and explains the connection. | Demonstrate restoration, spin, updated balance, and two distinct catalogue-grounded recommendations for different interests. No real money. Label the local fallback when the model is unavailable. Optional « Vrai ou Bluff ? » compares a catalogue entry with a decoy. |
| 4 · Faire revenir une mascotte d’antan · R7 | MUSEA, an original holographic guide, notices an empty year selection or a first restoration and offers one relevant next action. | Show two different contextual responses, choose « Masquer le guide », change room and verify silence. Restore the guide from settings. Pingu is a distinct game character. |
| 5 · IA qu’à demander · R2 | An MCP client can search exhibits, read a plaque, plan a tour and add an exhibit to a visit visible in the museum. | Connect using the team’s README, call at least three real tools, preview and confirm a write, then open the same visit on the site. Record transport, authorization and observed result. |

## Release evidence and decisions

R8 measures completion with a clean browser and records the observed outcome for V1–V5. Demonstrate one successful restoration and one safely retried restoration with the same balance. Check all four wing boundaries and the cross-decade tour. R5 records the witness count before and after a designated consented view. A refusal must leave the measurement count unchanged.

Before build handoff, R2/R3 agree the contracts and R8 supplies the first four entries. Before publication, R1 confirms partner rules including AI usage and upload locations, R5 verifies processors and storage durations, and R7/R4 sign off asset permissions. See the [team guide](../AGENTS.md) for freeze targets and the cut order.
