# Distinct Job Skills Implementation Plan

Goal is eleven mechanically distinct professions using the existing TypeScript shared rules, authoritative server and client UI.

Spec is docs/superpowers/specs/2026-12-01-distinct-job-skills-design.md.

- [x] Add failing public-action tests for each job, simultaneous settlement, resources, recovery and continuation.
- [x] Add optional Battle job state and a focused shared/job-combat.ts for resource preparation, delayed statuses, skill validation and combat descriptions.
- [x] Replace skill definitions and job preview copy, integrate symmetric effects with equipment, damage accounting, boss contribution and pending battles.
- [x] Display live state, recovery, counterplay and skill descriptions in battle and training UI. Update bot decisions to use legal resource-aware actions.
- [x] Run targeted tests, full tests, typecheck/build and browser verification at desktop and mobile sizes. Review state lifecycle and hidden choice handling.

Implementation rulings are combat-focused abilities and retaining level 1–5. Two skill slots and existing upgrade costs remain the progression entry points.


Verification record

- Initial eleven identity tests failed before implementation and passed afterward.
- Review regression tests reproduced and fixed empty-magazine guard break, cleanse penalties, guarding bear protection, and oath rewards against guard break.
- Aim rank regression reproduced and fixed by preserving the prepared bonus in Battle state, with legacy aim fallback.
- Resource-aware bots completed all 18 seeded matches with boss victories.
- Eleven class selection previews fit the 390×844 browser viewport. Combat and training controls were checked in the real browser.
