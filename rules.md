# MUSEA 2046 project rules

These rules apply across the museum project. Use the [team guide](AGENTS.md) to find the owner and the [PRD](docs/PRD.md) for the acceptance scenario.

1. **Keep one museum catalogue.** A year selects exactly one decade wing. A room, tour or collection points at the same exhibit ID. Carry the ID across the web, API and MCP tools.
2. **Make fiction legible.** Write the visitor experience in French. Identify each invented exhibit as « Souvenir imaginé », including exhibits dated before 2026. Display the label on deep links and shared plaques.
3. **Make the walk optional.** Every door, plaque, terminal and guide action must work through ordinary HTML links or buttons. Preserve focus, keyboard order, reduced effects, readable text at 200% zoom and a complete quiet visit. Sound starts muted.
4. **Serve the museum from one origin.** Bundle or self-host assets, fonts and scripts. Social links navigate only after activation. Keep embeds, remote fonts, tracking pixels and third-party browser SDKs out of page loads.
5. **Use original or licensed work.** Track each asset’s origin and permission. Keep the pixel aesthetic and dialogue conventions distinct from borrowed characters, sprites or music. R4 confirms rights to the partner-supplied Pingu artwork before inclusion.
6. **Match disclosures to behavior.** R5 records key name, purpose and duration for each cookie or browser-storage entry and updates the processing register for each data flow. Consent-gated measurement starts only after opt-in, stops on withdrawal, and offers equally easy refusal.
7. **Keep authority on the server.** The API validates IDs, handles tokens and checks visit ownership. Keep credentials server-side. Limit model requests to approved catalogue context. Confirm visit-changing MCP actions against the caller’s own visit.
8. **Keep rewards inside the fiction.** Mémoire tokens have no cash value, purchase or redemption. A restored exhibit grants its token once per visit. Retrying a spin replays its recorded outcome.
9. **Respect shared interfaces.** R3 owns design tokens and platform markup, R8 owns exhibit data and R2 owns API/MCP contracts. Coordinate a contract change with its consumers. R4 depends on stable classes and `data-platform` elements.
10. **Review what ships.** Run configured checks, test a meaningful failure, inspect desktop and narrow layouts, and compare network/storage observations with the notices. Record missing evidence explicitly.
