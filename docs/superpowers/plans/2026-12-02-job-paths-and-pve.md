# Job Paths and PvE Implementation Plan

Goal is twenty-two distinct specializations and fair mid/endgame resistance. Existing TypeScript authoritative rules, Three.js and browser UI remain the implementation stack.

Spec is docs/superpowers/specs/2026-12-02-job-paths-and-pve-design.md.

- [x] Add shared optional state and typed action options, then failing tests exercising real combat paths.
- [x] Implement and test world abilities in shared/path-world.ts, sabotage hooks, and client/src/path-world-ui.ts. Parent integrates authoritative act and UI entry points.
- [x] Implement and test level/region threat scaling and boss intents in shared/encounters.ts. Parent integrates reward freezing and intent effects.
- [x] Implement all combat path rules in shared/path-combat.ts, dynamic skill descriptions/options and symmetric combat accounting.
- [x] Integrate map markers, actionable controls, resource/counterplay feedback and bots. Verify legacy states and paused PvP.
- [x] Review independent changes, run full tests/build, deterministic balance simulation and real desktop/mobile UI checks.

Review focus includes hidden command choices, deferred damage/HP caps, replay-safe world spending, wounded-enemy continuity, and combinations of healing/cleansing/reflect effects.

Verified with 247 passing tests and the production TypeScript/Vite build. Eighteen seeded bot matches with two, four and six players reached a boss victory. Browser checks covered 390x844, 320x568, 844x390 and 1280x800, including oath selection, rank previews, city ward spending and shrine construction. Final review corrected wolf-form life steal reviving a dead fighter and added symmetric regressions.
