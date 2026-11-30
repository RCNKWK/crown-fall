# Crownfall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkboxes.

**Goal:** Deliver the approved 2–6 player turn-based board adventure, playable end-to-end locally and prepared for NAKALITE matches.
**Architecture:** Pure shared rules drive an authoritative ws room server. Three.js renders snapshots; DOM panels send validated actions. Platform adapter owns identity and durable result delivery.
**Tech Stack:** TypeScript strict, Node 22, ws, Three.js, Vite, node:test.
**Spec:** ../specs/2026-11-27-crownfall-design.md

## Global Constraints
2–6 seats; 36 nodes/8 towns; 35-second turns; 55-minute hard deadline; rounds 18/16/14/12/10. No Zombie access. No React. Server-only secrets. Original procedural assets. No persistent-world API.

## Review Focus
- Hostile actions out of turn must not mutate state (task 1).
- Timeout during battle must finish without infinite loops (task 1).
- Duplicate sockets and reconnect cannot create duplicate seats (task 2).
- Restart while reporting results must preserve queue (task 4).
- Mobile panels must leave gameplay and destination selection usable (task 3).

## Task 1: Shared rules and setup
Files: package.json, tsconfig.json, vite.config.ts, shared/{types,map,rules}.ts, tests/rules.test.ts.
Interfaces: createGame(seats,now), act(state,userId,action,now,rng), advanceTimeout(state,now,rng), destinations(pos,steps), rankings(state). All produce serializable Game state.
- [x] Write tests for connectivity, exact movement, authorization, purchases, battle, timeout, round caps and shared ranks; run red.
- [x] Implement graph, characters, economic/battle actions, automatic actions and deadline.
- [x] Run npm test and npm run typecheck; expect pass.

## Task 2: Rooms and network
Files: server/{rooms,index}.ts, shared/protocol.ts, tests/network.test.ts.
Consumes shared Game/actions; produces createGameServer({port,host,timing,platform}), WebSocket snapshot/error/welcome messages and close().
- [x] Write real WebSocket tests for 2/6 seats, start, unauthorized input, duplicate resume, reconnect and timed completion; run red.
- [x] Implement local create/join/ready/host/bots, validation, one active socket, timers, origin checks, static hosting.
- [x] Run network suite and complete suite; expect pass.

## Task 3: Playable client
Files: client/index.html, client/src/{main,scene,style,ui,net,audio}.ts/css.
Consumes snapshots, sends protocol actions. Scene draws 36 nodes and players; destination callback sends move action.
- [x] Add UI helper tests for escape and permitted-action presentation; run red.
- [x] Build original low-poly island, heroes, markers, combat/shop/event panels, results, sound, responsive layout and reconnect states.
- [x] Build then browser-check create/start/roll/move/combat/results and mobile layout; expect working controls and no browser errors.

## Task 4: Platform and resilience
Files: server/platform.ts, tests/platform.test.ts, .env.example.
Produces adapter identify(token), report(game), flush(); uses current match-kit contract with atomic pre-send durable queue.
- [x] Write fake API tests for roster, rejected tokens, retries, restart, no double rewards; run red.
- [x] Implement platform-only launch, roster auto-start, wait timeout, UI bridge and durable queue.
- [x] Run complete suite; expect pass.

## Task 5: Delivery
Files: README.md, docs/rules.md, docs/superpowers/progress.md.
- [x] Run typecheck/tests/build; perform real browser desktop/mobile check.
- [x] Request fresh code review; address important findings with regression tests.
- [x] Document commands, controls, staging needs and remaining real-player playtest limitation.

No git repository exists in Dokkapon or its parent: work directly in requested folder, no worktree/commit automation. User authorized implementation; proceed inline without another approval round.

Verification note: final suite passes 21 tests. Initial network RED was blocked by environment/dependency setup; regression RED failures for the four review findings were observed before fixes. Live platform API staging remains unverified.
