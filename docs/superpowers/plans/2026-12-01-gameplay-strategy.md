# Gameplay strategy implementation plan

> Execute inline with superpowers:executing-plans, test-driven-development and verification-before-completion.

**Goal** Complete secret personal quests, buildable equipment attributes, counterable sabotage and risky comeback contracts.

**Architecture** Shared quest and sabotage modules mutate authoritative state through existing actions. Per-viewer protocol projection protects personal objectives. Browser-safe UI helpers show the same catalogs and prices as the server.

**Tech stack** TypeScript, Node tests, WebSocket, Three.js.

**Spec** `docs/superpowers/specs/2026-12-01-gameplay-strategy-design.md`.

## Global constraints

Preserve current turns, bag limits, multiplayer simultaneous choices, save-result API and optional legacy fields. Work in source directory Dokkapon with no Git metadata. Validate requests before any resource mutation.

## Review focus

Personal quest leakage on all snapshot paths, reward replay, simultaneous lifesteal/reflection outcomes, one-visit shop seals, actual-income heists, movement-route consistency and contract expiration.

## Ordered tasks

- [x] Write failing quest tests through act and socket views. Add shared/quests.ts, optional types, bonus skill point accounting, creation RNG and combat/capture progress.
- [x] Write failing equipment tests. Extend shared/gear.ts and authoritative combat for separate weapon/armor attributes, actual-damage lifesteal and non-recursive reflection.
- [x] Write failing sabotage tests. Add shared/sabotage.ts, item validation, route effects, seal visits, income diversion, wards and dispel. Integrate bot use through the same actions.
- [x] Write failing comeback-contract tests. Integrate eligibility, acceptance, expiration and one-time risky rewards with quests.
- [x] Add client/src/gameplay.ts and integrate quest dialog, shop, item target selection, build details, route warnings and notifications. Verify all UI actions at desktop/mobile sizes.
- [x] Run all tests, typecheck, build, live normal and seeded playtests, and an independent final review. Update docs/rules.md and record any decisions and remaining limitations here.

## Verification results

- Full automated suite passed all 115 tests, including real two-player WebSocket secrecy and resume checks.
- TypeScript checking and the production Vite build passed.
- Chrome tested quest viewing, bounty acceptance, both equipment slots, trap target selection, wards, heists, dispel, route warnings and sealed-shop landing at desktop 1440×900 and mobile 390×844. No page or protocol errors occurred.
- A separate normal two-player room started on the real server. Both snapshot projections exposed only the viewer’s quest. The host rolled and moved through normal UI controls.
- Eighteen seeded bot matches with two, four or six players finished through final-boss victories. State checks kept money finite and nonnegative and inventories within four slots.
- Independent reviews led to persistent wounded HP after guard reflection and named completed/remaining quest goals. Simulation led to a regression test preventing bounty duels on boss tiles.

## Decisions and remaining limitations

The specified prices, rewards, thresholds and durations are initial balance values chosen for this implementation. Competitive balance still needs human multiplayer sessions. Simultaneous PvE defeat awards victory rewards and then applies ordinary death penalties and recovery. Final-boss finishing keeps the existing immediate-win rule.

The updated preview runs at http://127.0.0.1:2594/. Source work is in Dokkapon. Publishing was outside this request.
