# Continuing Combat Implementation Plan

> Execute inline with test-driven-development and executing-plans. Run a final independent review.

**Goal** Show boss readiness, wait indefinitely for PvP choices, resume unfinished combat on the next participant turn and add profession-specific skill effects.

**Architecture** Shared rules own persisted battle commitments and paused clock accounting. Existing server projection hides choice locks. Client markup explains readiness and renders effects from authoritative exchanges.

**Tech Stack** TypeScript, Three.js, CSS and existing Node test suite.

- [x] Add regression tests for untimed PvP, resumed PvE/PvP, shared opponent resolution, pause state, boss requirements and skill effect themes.
- [x] Implement battle scheduling and server timeout/bot integration. Update the superseded duel-expiry test.
- [x] Integrate boss checklist, paused timer text and confirmed skill effects. Preserve compact/reduced-motion layouts.
- [x] Review, run full tests/typecheck/build and Chrome playtests. Restart the real preview.

## Verification results

- Shared battle queue resumes PvE on the original player's next turn and PvP on either participant's next turn. Exchange command identifiers remain monotonic across segments, while the visible counter starts a new three-exchange segment.
- Prepared strikes, town protection and full-health enemy snapshots survive pauses. Defeating a shared enemy or replacing its guardian with an invasion clears matching older commitments.
- PvP pauses both turn and match clocks, preserves hidden choice locks and accepts a late second choice. Disconnected participants retain automated takeover. Bounty bots skip committed targets.
- Added the boss checklist with live missing requirements and separately labeled preparation advice. Added distinct confirmed skill animation motifs for all eleven jobs, plus a static reduced-motion treatment.
- Independent review findings about committed bounty targets and replacement enemies were reproduced with failing tests, corrected and independently rechecked. Added a regression rejecting delayed commands from previous turn segments.
- Final suite passed 155/155. TypeScript and production build passed. Vite retains its existing large-bundle advisory.
- Chrome passed boss dialogs at 1440×900, 390×844 and 844×390, fourteen-second PvP wait without countdown, three-exchange PvP/PvE continuation, all eleven skill motifs and reduced motion. No browser errors.
- Real two-player create/join/start, private quest snapshots and roll/move passed. Homepage fit passed four viewport sizes. Eighteen seeded bot matches with two, four and six players all finished through a boss victory.
- Real preview restarted at http://127.0.0.1:2594/ using the final rules and client build.
