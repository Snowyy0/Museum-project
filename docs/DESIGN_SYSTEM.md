# MUSEA 2046 · Chrono-Museum design system

**Design owners:** R3 for interaction and tokens, R7 for the guide and visual identity. **Status:** proposed production values for team review. The supplied scene establishes the art direction. Its embedded lettering, menu language and progress count are illustrative.

![Lobby reference with four arched decade doors, a cyan holographic guide, amber gallery lights and a central tour entrance](lobby-reference.png)

## The first screen

Make the hall feel like a place that was already old when someone installed a hologram in it. A burgundy runner and gold-edged floor tiles lead from the visitor’s feet to MUSEA’s cyan projection. Four wooden arches read left to right by date even when their lights are off. Give each door a unique silhouette and a written year range. Use a front-facing lobby like the reference, then top-down or isometric rooms for exploration.

On desktop, place « Accueil », « Expositions », « Visites guidées », « Collections » and « À propos » in the header. Put the four doors in the main landmark. Beneath the guide, use one primary action, « Commencer la visite ». A visitor can enter any door directly. Keep « Vue en liste », display settings and « Souvenirs restaurés » easy to reach. Use real French HTML text for signs, dates and actions. Native controls sit above the decorative art layer.

| Door | Identifying object | First thing a visitor can do |
| --- | --- | --- |
| 2006–2015 · Le monde connecté | An open laptop under an amber lamp | Read a plaque about a shared invention |
| 2016–2025 · La décennie de l’accélération | A small solar panel beneath a teal arch | Choose a year at the terminal |
| 2026–2035 · Humains et nouvelles frontières | A violet rocket on a brass nameplate | Open the 2032 seed-exchange bench exhibit |
| 2036–2046 · Vers de nouveaux horizons | A ringed planet in warm gold | Explore an imagined human adventure |

## From room to restored plaque

[Open the interactive visitor journey](museum-visit.html) to follow the three entrances to one exhibit.

1. **Room.** Keep an exit to « Retour au hall », a wing heading, labelled year selector and list toggle in normal document flow. The scenery contains illuminated glass cases, gold-framed pixel murals and clickable plaques. Case and list entry link to the same URL.
2. **Plaque.** Present the exhibit name, year, room, « Souvenir imaginé », an original illustration and its French story. A solid black text panel with a double ivory border recalls RPG dialogue. A readable example action is « Restaurer ce souvenir ».
3. **Restoration.** Let a muted image recover its colour, keeping the text fully opaque throughout. Show a written state, updated count and next action. Under reduced effects, update the text and illustration immediately. Use the number of actual exhibits for museum progress or clearly label the selected tour’s total.
4. **Guide.** MUSEA may say « Aucun souvenir pour cette année. Veux-tu explorer toute l’aile ? » with « Voir toute l’aile » and « Masquer le guide ». Keep commentary dismissible. Show full sentences at once, with no forced typewriter wait. The casino curator recommends exhibits. Pingu appears in the optional game.

## Proposed production tokens

| CSS token | Value | Use |
| --- | --- | --- |
| `--color-hall` | `#211613` | Deep espresso under the woodwork |
| `--color-wood` | `#59362E` | Mahogany door surrounds |
| `--color-bronze` | `#A87850` | Decorative rails and frame edges |
| `--color-amber` | `#FFD38A` | Lamp light and active door inscriptions on espresso |
| `--color-dialogue` | `#121016` | Opaque plaque, dialogue and control surfaces |
| `--color-text` | `#FFF1D5` | Ivory text and dialogue borders |
| `--color-focus` | `#78F2EB` | Cyan focus outlines and tour action on dialogue background |
| `--color-error` | `#FFAA9F` | Error text paired with an icon and recovery action |
| Type | Local licensed pixel face, e.g. Press Start 2P, falling back to monospace | Short titles and dates only. Verify French accents and the font licence before shipping. |
| Body type | System sans-serif, 1rem minimum, 1.5 line height | Plaques, navigation, subtitles, errors and mobile copy |
| Spacing and edges | 4, 8, 12, 16, 24, 32 px. Square corners and 2 px borders. | Align plaques to tile edges. Keep prose to about 60 characters per line. |

For each text pair, test contrast on the actual opaque panel. Target at least 4.5:1 for body text and 3:1 for large text, focus indicators and meaningful control boundaries. Bronze trim is decorative. Scene lighting may vary without altering text contrast. Preserve crisp sprite edges through integer scaling where possible. Use original or licensed art. The supplied image is an internal reference, pending any rights decision for publication.

## Components and responsive behavior

| Component | Interaction and states |
| --- | --- |
| Door / exhibit plaque | Use a link with the complete accessible name. On hover brighten the trim, on focus draw a 3 px cyan outline with a dark gap. Mark the current location in text. |
| Tour / restore action | Native button for a state change, link for navigation. Pending text « Restauration… » blocks duplicate activation. Success « Souvenir restauré ». On error retain the plaque and offer « Réessayer ». |
| Year terminal | Native labelled select plus an « Toutes les années » option. Update the list heading/count. If empty, offer « Voir toute l’aile ». Associate error or helper text with the field. |
| Guide / dialogue | Use a non-modal panel for hints. Announce only user-triggered results. For a modal settings panel, give it a name, place focus inside, support Escape and restore the opening control. |
| Recovery meter | Show a written numerator, denominator and scope alongside the bar. With zero eligible exhibits, explain the empty selection and offer all years. |
| Effects / sound | Honour system reduced motion on first load. Expose « Réduire les effets », « Contraste élevé » and text size controls. Sound is opt-in. CRT or glitch effects are brief, confined to terminals and removed in reduced mode. |
| Gallery game | Start only by explicit action. Offer visible keyboard controls, pause and quit. Optional play never blocks a plaque, the tour or a token award. |

At wide widths, keep the four doors on one horizontal line with MUSEA at the centre of the composition. When labels no longer fit, move the guide above a two-column door grid. At 480 CSS px and below, stack signed doors as full-width links and place the tour action near the top. Let the header wrap. Provide at least 44 × 44 CSS px activation areas. Scenery can crop. All controls, descriptions and statuses must reflow, including at 320 CSS px and 200% zoom.

## Pingu game controls and feedback

The game is a web overlay in the museum. Keep game controls in a responsive container, and size the play area from its available space. Keep pause, score and exit controls inside the visual safe area as the window resizes or changes orientation. Crop or rearrange scenery before shrinking controls or French copy. Read game state from explicit events such as `jumped`, `landed`, `platform_hit` and `memory_collected`. Set initial score and state once when opening, then update the HUD on those events.

Model the play view, pause panel and exit confirmation as a stack. Opening the game focuses its first action. Pause and confirmation panels receive focus and contain keyboard or gamepad navigation while open. Closing a panel restores focus to the previous control. The pause panel stays responsive while play is stopped. Mouse input may move focus, but it never leaves the open screen without a selection. Give focus a visible outline distinct from hover and provide directional key, touch and gamepad controls alongside pointer input.

Bundle event feedback behind one `feedback(event)` entry point. Use a small eased scale pop for a collectible and brief dust or a gentle visual bounce on landing. Reserve the strongest response for finishing a game round. Do not shake the page or distort the exhibition layout. Feedback must not move a platform's collision geometry, delay navigation or prevent inputs. Mute audio by default.

Offer « Réduire les effets », « Réduire les flashs » and a shake strength setting from 0 to 100%. Avoid large flashes, and never exceed three per second. If reduced effects are enabled, replace movement and flash with a persistent label or tint while keeping score and rewards unchanged. Ensure every animation returns to its starting size and position, including when events overlap.

## Screen checks

Follow [V1–V5](PRD.md) with the imagery hidden, then with just the keyboard. A tester should still find all four wings, select 2032, restore the sample exhibit once, read the progress count and return to the initiating entry. Repeat with reduced effects and high contrast. Inspect a narrow layout with the longest French door and an empty year. R3 records the observed result and approves the final tokens after testing the implemented UI.

For the game screen, verify focus on open, pause, confirmation, and close. Review at 1280×720, 2560×1080, and 1080×2340 where practical. Repeat the same landing and pickup with reduced effects enabled. Confirm the score is event-driven and that overlapping feedback ends at rest. Physical gamepad coverage remains a team playtest after the game implementation exists.
