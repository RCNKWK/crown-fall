# Progression and combat implementation plan

> Execute inline using superpowers:executing-plans, test-driven-development and verification-before-completion.

**Goal** Complete the ordered gameplay progression after town services.

**Architecture** Shared catalogs define job passives, paths and relics. Existing authoritative combat settles all effects and rewards. The client uses these same catalogs in selection, skill training, shop, battle and boss presentation.

**Tech stack** TypeScript, Node tests, Three.js, WebSocket.

**Spec** `docs/superpowers/specs/2026-12-01-progression-combat-design.md`.

## Global constraints

Use current multiplayer action and snapshot entry points. Preserve old missing-field player records. New player records start with zero sigils. Validate complete actions before mutation. Match existing cooldown and simultaneous PvP semantics.

## Review focus

Repeat and forged commands, healing limits, per-battle preparation reset, discounts shared by all toll paths, boss reward exactly once, legacy records, final API reporting.

## Ordered tasks

1. Add `tests/progression.test.ts` for path gating, passives and legacy defaults. Run failing tests. Implement `shared/job-traits.ts` and integrate in `shared/types.ts`, `shared/rules.ts`. Run whole suite.
2. Add failing tests for relic purchase, replacement, price, wealth and toll reductions. Implement `shared/gear.ts` and integrate every toll transaction and combat. Run whole suite.
3. Add failing tests for break/guard/attack outcomes, enemy guard and hidden PvP choices. Extend `shared/encounters.ts` and combat settlement. Run whole suite.
4. Add failing tests for sigil rewards, boss eligibility, real damage contributions and phase behavior. Implement shared state/rewards and adapt old tests whose requested rules changed. Run whole suite.
5. Integrate every mechanic through `client/src/main.ts` and shared browser-safe markup helpers, update Thai rules, build, run all tests and inspect live desktop/mobile entry points. Perform author review and the independent whole-change review.

## Progress

- Town services verified with 67 tests and a real Chrome/WebSocket two-player playthrough at desktop and mobile widths.

- Completed all five ordered tasks. Independent review found no important defects. Its tactical-feedback observation was reproduced with a failing test and fixed so finishing guard breaks retain feedback.
- TypeScript and production build passed. All 85 tests passed, including multiplayer and result API tests.
- Live Chrome/WebSocket two-player town playthrough passed. Seeded UI fixtures verified path selection, relic purchase, guard breaks and rage-phase boss contributions at desktop/mobile widths with zero browser errors.
- Simulated 18 complete bot matches across 2, 4 and 6 players. All 18 ended by defeating the boss, with finite balances and valid inventories. This verifies progression reachability. Player enjoyment and balance require human playtesting.
- Ruling — Relics use lifegain, damage protection and toll discounts for the initial equipment choice. The proposed reflected-damage example can be evaluated after simultaneous-knockout rules are designed.
- Ruling — Preserve old records without the sigil field by using their existing level gate. New matches initialize zero sigils and enforce both requirements.
