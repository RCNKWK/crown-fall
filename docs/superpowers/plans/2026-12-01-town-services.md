# Town services implementation plan

> Execute inline using superpowers:executing-plans with test-driven-development and verification-before-completion.

**Goal** Give all eight Crownfall towns distinct services through normal multiplayer turns.

**Architecture** A shared catalog supplies price quotes and availability to both client and authoritative server. The server validates the complete transaction before changing any player state. Existing turn, combat, movement and bot entry points consume these services.

**Tech stack** TypeScript, Three.js, WebSocket, Node test runner.

**Spec** `docs/superpowers/specs/2026-12-01-town-services-design.md`, approved through the user's instruction to continue.

## Global constraints

- Keep the existing multiplayer project and server authority.
- Preserve current map node IDs and existing data without newly added fields.
- Limit services to one successful choice per stop, then transition to end.
- All prices and results follow the spec, including owner discount and visitor toll.
- Work in the existing source directory, which has no Git metadata. Preserve the separate publishing checkout for the user's later commit request.

## Review focus

- Repeated and forged requests must leave balances consistent.
- Visitor services transfer toll once and reject insufficient total funds.
- Full bags, max equipment, max level and existing wards have actionable feedback.
- Ferry movement must preserve ordinary subsequent movement and timeout handling.
- Ward consumption must cover every PvE exit, without modifying PvP.

## Task 1 — Authoritative town services

Files `shared/town-services.ts`, `shared/types.ts`, `shared/rules.ts`, `tests/town-services.test.ts`.

Interfaces `townServiceOptions(game, player, node)` returns service choices with id, title, detail, icon, cost, toll, total and optional disabled reason. Action `{type: "townService", service: string, target?: number}` is validated against this catalog.

- [x] Write tests through `act()` for each town, owner/visitor pricing, failed transactions, replay, out-of-turn, ferry targets, observatory restrictions and old player records.
- [x] Run the tests and confirm they fail because the action is missing.
- [x] Implement the catalog and command using existing equipment, XP and item logic.
- [x] Run targeted tests and the entire suite. Expect zero failures.

## Task 2 — Ward and bots

Files `shared/rules.ts`, `tests/town-services.test.ts`.

Interfaces optional player `townWard`, `observatoryRound`; optional battle `townWard` tracks whether this PvE consumed the player's ward. `autoAction()` selects available useful services through the same command.

- [x] Write and run failing tests for ward mitigation and consumption on victory, knockout, retreat, third exchange and match timeout, plus PvP preservation and bot services.
- [x] Apply ward once at PvE entry and keep it scoped to that battle. Add bot priorities without purchasing useless services repeatedly.
- [x] Run the full test suite. Expect zero failures.

## Task 3 — Map and controls

Files `client/src/main.ts`, `client/src/scene.ts`, `client/src/style.css`, `docs/rules.md`.

- [x] Render all catalog choices with effects, discount, toll and total. Send the shared action from data attributes.
- [x] Show city role in map labels and route previews, and ward status in roster and combat.
- [x] Add responsive service layout and update game rules.
- [x] Run typecheck, production build and full suite. Exercise real rendered controls at desktop and narrow sizes where available.

## Progress

- Initial design reviewer was temporarily unavailable. The subsequent independent implementation review completed and found no important blocking defects.
- Author design check clarified that buying a ward consumes it at the next PvE start. This makes every combat exit safe and preserves the ward through PvP.

- Completed with 67 passing tests, production build and live two-player desktop/mobile playtest. Owner armor service charged exactly 80 coins and no browser errors occurred.
