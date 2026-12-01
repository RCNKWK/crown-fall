# Regional Map Implementation Plan

> Implement inline using executing-plans and test-driven-development. A fresh reviewer checks the design and completed work. Source Dokkapon has no Git metadata. Commit/push occurs on user request.

**Goal** Complete regional gameplay, explicit route tradeoffs, observatory foresight and evolving town models.

**Architecture** Shared regional catalogs and path validation feed authoritative actions and client previews. Server-only planned world events project to private purchased forecasts. Three.js models expose update/animate methods using game state.

**Tech Stack** TypeScript, Three.js, Node test runner, WebSocket.

**Spec** docs/superpowers/specs/2026-12-01-regional-map-design.md

## Global constraints

Preserve 36 tiles, existing services, old path-less move commands, optional legacy fields and simultaneous PvP. Validate requests before mutation. Keep regional enemy HP and identity persistent. Every displayed quote matches the transaction.

## Review focus

- Multiple paths to one destination must apply identical selected damage and animation.
- Rejected paths must preserve items, HP, position and revision.
- Forecasts must use the actual next event and stay private on reconnect.
- Fallen winners must remain fallen after regional XP or relic rewards.
- Siege and level visual state must reset after recovery and rematches, and reduced motion must be stable.

## Tasks

- [x] Write failing regional tests. Add shared regions catalog, monster rewards and stats, woodland milestone, mist curse, regional treasure table and lunar smith options. Run focused tests and full suite.
- [x] Write failing route tests. Expose all simple paths, validate selected path, apply nonlethal ambush once, record last move. Add UI route choice and authoritative trace integration. Run focused tests and full suite.
- [x] Write failing forecast tests. Refactor planned world events, add observatory service and per-viewer projection. Test forecasts, unavailable events, atomicity and real socket privacy. Run full suite.
- [x] Add town fortifications, owner emblems, siege smoke/debris/fleeing townsfolk and regional environmental animation. Add testable visual state and geometry checks.
- [x] Add regional field guide, route previews, current region and forecast UI. Check markup using tests, real Chrome desktop/mobile, both motion settings, and normal multiplayer entry.
- [x] Run independent final review, regressions, complete test suite, typecheck/build and bot simulations. Update rules and record results here. Restart local preview on 2594.

## Verified results

- The complete automated suite passed 137 of 137 tests. TypeScript checking and the production Vite build passed.
- Real WebSocket clients bought an observatory forecast through normal actions, verified both viewer projections, and resumed the purchasing player with their private forecast intact.
- Chrome completed nine regional-map flows at 1440 by 900 and 390 by 844. Both normal confirmation and repeated destination clicks used the selected alternate path. The chosen path bypassed the other route's trap and deducted exactly 12 HP. No page or protocol errors occurred.
- Browser checks covered the four-region guide, opening at its heading, wrapped route text, private forecast, amber ferry, lunar armor upgrade, mist treasure payout, curse warning, and both motion settings.
- Eighteen seeded two-, four- and six-player bot matches ended with final-boss victories. Money remained finite and nonnegative and bags stayed within four items.
- The real preview was restarted on port 2594. A normal two-player room created through the browser started, rolled and moved successfully.

## Review and decisions

The fresh reviewer confirmed private snapshot wiring, selected-path validation, both movement confirmation controls and bot legality. Three findings were reproduced with failing tests and corrected. Planned theft cancels when its target has no money. Owner crests recolor with ownership. Ambush landing metadata now records the destination.

The developer selected regional stat and reward values, the one-time woodland relic milestone, 12 HP nonlethal shortcut ambushes, and 80 coin observatory forecasts as initial balancing values. Competitive balance still needs human multiplayer sessions.

Visual testing exposed clipped route text and an initially scrolled guide. The final browser run verifies wrapped buttons and an initially visible guide heading. Camera framing now fits the projected board between the roster and action panel, with a dedicated geometric regression test and desktop/mobile screenshots.

Map geometry, multiplayer transport and procedural Three.js art remain the existing project foundation. Source work stays in Dokkapon.
