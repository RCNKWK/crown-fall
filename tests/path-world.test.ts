import test from "node:test";
import assert from "node:assert/strict";
import { act, createGame } from "../shared/rules.ts";
import { executePathAction, expirePathSites, dropCargo, pathActionOptions } from "../shared/path-world.ts";
import { triggerRouteTraps } from "../shared/sabotage.ts";
import { pathWorldMarkup, pathTileMarkup } from "../client/src/path-world-ui.ts";
import type { Game, Job, PathWorldCommand, Player } from "../shared/types.ts";
function setup(job: Job = "ranger", path: 0 | 1 = 0) {
  const g = createGame([{ id: "a", name: "A", job, bot: false }, { id: "b", name: '<img onerror="x">', job: "mage", bot: false }], 1000);
  g.turn = 0;
  g.phase = "roll";
  const p = g.players[0];
  p.jobPath = path;
  p.coins = 500;
  p.pos = job === "ranger" && path === 1 ? 1 : 2;
  return { g, p, q: g.players[1] };
}
function run(g: Game, command: PathWorldCommand, node?: number, target?: string) {
  return executePathAction(g, g.players[0], { type: "pathAction", command, node, target });
}
test("world actions reject invalid selections and phases without mutation", () => {
  const { g, p } = setup();
  for (const change of [() => run(g, "trap", 29), () => run(g, "trap", 3, "b"), () => run(g, "loadCargo")]) {
    const before = JSON.stringify(g);
    assert.throws(change);
    assert.equal(JSON.stringify(g), before);
  }
  g.phase = "move";
  const before = JSON.stringify(g);
  assert.throws(() => run(g, "trap", 3));
  assert.equal(JSON.stringify(g), before);
  g.phase = "roll";
  run(g, "trap", 3);
  const after = JSON.stringify(g);
  assert.throws(() => run(g, "trap", 1));
  assert.equal(JSON.stringify(g), after);
  assert.equal(p.coins, 460);
});
test("fortification consumes energy and caps ward", () => {
  const { g, p } = setup("knight", 1);
  p.pos = 1;
  p.pathEnergy = 2;
  g.towns[1] = { owner: p.id, level: 1, ward: 50 };
  run(g, "fortify");
  assert.equal(g.towns[1].ward, 60);
  assert.equal(p.pathEnergy, 1);
});
test("caravan trades across districts and drops cargo on defeat", () => {
  const { g, p } = setup("ranger", 1);
  run(g, "loadCargo");
  assert.equal(p.coins, 440);
  assert.equal(p.cargo?.district, 0);
  g.usedPathAction = false;
  assert.throws(() => run(g, "sellCargo"));
  p.pos = 9;
  run(g, "sellCargo");
  assert.equal(p.coins, 600);
  assert.equal(p.cargo, undefined);
  g.usedPathAction = false;
  run(g, "loadCargo");
  dropCargo(g, p, g.players[1]);
  assert.equal(p.cargo, undefined);
});
test("sites charge visitors, reward shrine owner, and transfer ownership", () => {
  const { g, p, q } = setup("cleric", 0);
  run(g, "buildShrine");
  assert.equal(p.coins, 420);
  assert.equal(g.pathSites?.[0].charges, 3);
  g.turn = 1;
  q.pos = p.pos;
  q.hp = 20;
  q.coins = 100;
  g.usedPathAction = false;
  executePathAction(g, q, { type: "pathAction", command: "useSite", node: p.pos });
  assert.equal(q.hp, 40);
  assert.equal(q.coins, 90);
  assert.equal(p.pathEnergy, 1);
  assert.equal(g.pathSites?.[0].charges, 2);
  g.usedPathAction = false;
  executePathAction(g, q, { type: "pathAction", command: "claimSite", node: p.pos });
  assert.equal(g.pathSites?.[0].owner, q.id);
  assert.equal(q.coins, 50);
});
test("groves allow owner harvest and rival destruction", () => {
  const { g, p, q } = setup("druid", 1);
  run(g, "plantGrove");
  g.usedPathAction = false;
  p.pathEnergy = 2;
  run(g, "harvest", p.pos);
  assert.equal(p.pathEnergy, 3);
  assert.equal(g.pathSites?.length, 0);
  g.usedPathAction = false;
  run(g, "plantGrove");
  g.turn = 1;
  q.pos = p.pos;
  g.usedPathAction = false;
  executePathAction(g, q, { type: "pathAction", command: "destroySite", node: p.pos });
  assert.equal(g.pathSites?.length, 0);
});
test("site expiry cleans exhausted and orphan sites and old saves", () => {
  const { g } = setup();
  expirePathSites(g);
  assert.equal(g.pathSites, undefined);
  g.pathSites = [{ owner: "a", kind: "grove", node: 2, charges: 3, expiresRound: g.round + 4 }];
  g.round += 4;
  expirePathSites(g);
  assert.deepEqual(g.pathSites, []);
});
test("only an unblocked path trap marks its actual victim for legal pursuit", () => {
  const { g, p, q } = setup();
  run(g, "trap", 3);
  q.prankShield = true;
  triggerRouteTraps(g, q, [3]);
  assert.equal(p.ambushMark, undefined);
  g.usedPathAction = false;
  run(g, "trap", 3);
  triggerRouteTraps(g, q, [3]);
  assert.equal((p as Player).ambushMark?.target, q.id);
  g.usedPathAction = false;
  q.recoveryTurns = 0;
  assert.throws(() => run(g, "ambush", undefined, q.id));
  delete q.recoveryTurns;
  g.pendingBattles = [{ player: q.id, node: q.pos, wounded: false, battle: {} as never }];
  assert.throws(() => run(g, "ambush", undefined, q.id));
  delete g.pendingBattles;
  assert.equal(run(g, "ambush", undefined, q.id).ambushTarget, q.id);
  assert.equal(p.pos, q.pos);
  assert.equal(p.ambushMark, undefined);
});
test("sheriff targets richer living rivals and markup escapes names and attributes", () => {
  const { g, p, q } = setup("gunslinger", 1);
  q.coins = 600;
  assert.ok(pathActionOptions(g, p).some(o => o.command === "mark"));
  const html = pathWorldMarkup(g, p);
  assert.ok(html.includes('data-cmd="path-action"'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<img'));
  run(g, "mark", undefined, q.id);
  assert.equal(p.pathTarget, q.id);
  q.id = 'b" onclick="x';
  g.pathSites = [{ owner: q.id, node: 2, kind: "shrine", charges: 3, expiresRound: g.round + 4 }];
  assert.ok(!pathTileMarkup(g, 2).includes('<img'));
});
test("site ownership and resources are checked before any mutation", () => {
  const { g, p, q } = setup("cleric", 0);
  run(g, "buildShrine");
  g.usedPathAction = false;
  p.pos = 3;
  let before = JSON.stringify(g);
  assert.throws(() => run(g, "buildShrine"));
  assert.equal(JSON.stringify(g), before);
  g.turn = 1;
  q.pos = 2;
  q.coins = 5;
  before = JSON.stringify(g);
  assert.throws(() => executePathAction(g, q, { type: "pathAction", command: "useSite", node: 2 }));
  assert.equal(JSON.stringify(g), before);
  q.coins = 100;
  q.recoveryTurns = 0;
  before = JSON.stringify(g);
  assert.throws(() => executePathAction(g, q, { type: "pathAction", command: "claimSite", node: 2 }));
  assert.equal(JSON.stringify(g), before);
});
test("item traps never mark a victim and expired marks cannot pursue", () => {
  const { g, p, q } = setup();
  g.traps = [{ node: 3, by: p.id, expiresRound: g.round + 2 }];
  triggerRouteTraps(g, q, [3]);
  assert.equal(p.ambushMark, undefined);
  p.ambushMark = { target: q.id, expiresRound: g.round };
  const before = JSON.stringify(g);
  assert.throws(() => run(g, "ambush", undefined, q.id));
  assert.equal(JSON.stringify(g), before);
  expirePathSites(g);
  assert.equal(p.ambushMark, undefined);
});
test("markup escapes the target data attribute", () => {
  const { g, p, q } = setup("gunslinger", 1);
  q.coins = 999;
  q.id = 'b" onclick="alert(1)';
  const html = pathWorldMarkup(g, p);
  assert.ok(html.includes('data-target="b&quot; onclick=&quot;alert(1)"'));
  assert.ok(!html.includes('data-target="b" onclick='));
});
test("site visitor fees reach the current owner after shrine capture", () => {
  const { g, p, q } = setup("cleric", 0);
  run(g, "buildShrine");
  g.turn = 1;
  q.pos = p.pos;
  q.coins = 100;
  q.hp = 20;
  g.usedPathAction = false;
  executePathAction(g, q, { type: "pathAction", command: "useSite", node: p.pos });
  assert.equal(p.coins, 430);
  assert.equal(q.coins, 90);
  g.usedPathAction = false;
  executePathAction(g, q, { type: "pathAction", command: "claimSite", node: p.pos });
  g.turn = 0;
  g.usedPathAction = false;
  p.hp = 20;
  executePathAction(g, p, { type: "pathAction", command: "useSite", node: p.pos });
  assert.equal(p.coins, 420);
  assert.equal(q.coins, 60);
  assert.equal(q.pathEnergy, 1);
});
test("ambush starts untimed PvP on castle and boss tiles without landing encounters", () => {
  for (const node of [0, 35]) {
    const { g, p, q } = setup();
    q.pos = node;
    p.ambushMark = { target: q.id, expiresRound: g.round + 2 };
    act(g, p.id, { type: "pathAction", command: "ambush", target: q.id }, 1100, () => 0);
    assert.equal(p.pos, node);
    assert.equal(g.phase, "combat");
    assert.equal(g.battle?.kind, "pvp");
    assert.equal(g.battle?.target, q.id);
    assert.equal(g.battle?.deadline, 0);
    assert.equal(g.usedPathAction, true);
    assert.deepEqual(g.destinations, []);
  }
});
test("normal movement triggers path traps and marks the moving player", () => {
  const { g, p, q } = setup();
  run(g, "trap", 3);
  g.turn = 1;
  g.phase = "move";
  g.dice = 1;
  g.destinations = [3];
  q.pos = 2;
  q.hp = 70;
  act(g, q.id, { type: "move", node: 3, path: [3] }, 1100, () => 0);
  assert.equal(q.hp, 45);
  assert.equal(q.slow, 1);
  assert.equal(p.ambushMark?.target, q.id);
  assert.equal(g.traps?.length, 0);
});
test("banked fortification absorbs damage in a rival town challenge", () => {
  const { g, p, q } = setup("knight", 1);
  p.pos = 1;
  p.pathEnergy = 1;
  g.towns[1] = { owner: p.id, level: 1 };
  run(g, "fortify");
  g.turn = 1;
  g.phase = "encounter";
  q.pos = 1;
  g.usedPathAction = false;
  const plain = structuredClone(g);
  plain.towns[1].ward = 0;
  for (const game of [g, plain]) {
    act(game, q.id, { type: "challenge" }, 1100, () => 0);
    act(game, q.id, { type: "fight", choice: "attack", exchange: 0 }, 1200, () => 0);
  }
  const absorbed = 20 - (g.towns[1].ward ?? 0);
  assert.ok(absorbed > 0);
  assert.equal(g.battle!.hp - plain.battle!.hp, absorbed);
});
test("duel knockout removes cargo without granting an extra cargo payout", () => {
  const { g, p, q } = setup("ranger", 1);
  run(g, "loadCargo");
  p.hp = 1;
  q.weapon = 100;
  q.pos = p.pos;
  g.phase = "encounter";
  act(g, p.id, { type: "challenge", target: q.id }, 1100, () => 0);
  act(g, p.id, { type: "fight", choice: "attack" }, 1200, () => 0);
  const before = q.coins;
  act(g, q.id, { type: "fight", choice: "attack" }, 1300, () => 0);
  assert.equal(p.cargo, undefined);
  assert.equal(p.hp, 0);
  assert.ok(p.recoveryTurns !== undefined);
  assert.equal(q.coins - before, Math.floor(440 * 0.15));
  assert.deepEqual(q.cargo, { district: 0, value: 160 });
});
test("duel winners seize a cloned cargo and repeated knockout cannot duplicate it", () => {
  const { g, p, q } = setup("ranger", 1);
  run(g, "loadCargo");
  const original = p.cargo;
  const coins = q.coins;
  dropCargo(g, p, q);
  assert.deepEqual(q.cargo, { district: 0, value: 160 });
  assert.notEqual(q.cargo, original);
  assert.equal(p.cargo, undefined);
  assert.equal(q.coins, coins);
  const seized = q.cargo;
  dropCargo(g, p, q);
  dropCargo(g, p);
  assert.equal(q.cargo, seized);
  assert.equal(q.coins, coins);
});
test("a winner with cargo keeps their own goods while defeated goods are lost", () => {
  const { g, p, q } = setup("ranger", 1);
  run(g, "loadCargo");
  q.cargo = { district: 2, value: 160 };
  const existing = q.cargo;
  dropCargo(g, p, q);
  assert.equal(q.cargo, existing);
  assert.equal(p.cargo, undefined);
});
test("PvE cargo loss has no recipient or coin payout", () => {
  const { g, p, q } = setup("ranger", 1);
  run(g, "loadCargo");
  const balances = g.players.map(player => player.coins);
  dropCargo(g, p);
  assert.equal(p.cargo, undefined);
  assert.equal(q.cargo, undefined);
  assert.deepEqual(g.players.map(player => player.coins), balances);
});
test("caravan loading requires a town or shop and rejects other tiles atomically", () => {
  for (const node of [0, 2]) {
    const { g, p } = setup("ranger", 1);
    p.pos = node;
    const before = JSON.stringify(g);
    assert.throws(() => run(g, "loadCargo"));
    assert.equal(JSON.stringify(g), before);
    assert.ok(pathActionOptions(g, p).find(o => o.command === "loadCargo")?.disabled);
  }
});
test("a non-caravan looter can sell seized cargo at another district station", () => {
  for (const node of [9, 12]) {
    const { g, p } = setup("mage", 0);
    p.cargo = { district: 0, value: 160 };
    p.pos = 2;
    const before = JSON.stringify(g);
    assert.throws(() => run(g, "sellCargo"));
    assert.equal(JSON.stringify(g), before);
    p.pos = node;
    const coins = p.coins;
    run(g, "sellCargo");
    assert.equal(p.coins, coins + 160);
    assert.equal(p.cargo, undefined);
    assert.ok(!pathActionOptions(g, p).some(o => o.command === "loadCargo"));
  }
});
