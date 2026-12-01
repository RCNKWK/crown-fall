import { test } from "node:test";
import assert from "node:assert/strict";
import { act, advanceTimeout, autoAction, createGame, maxHp } from "../shared/rules.ts";
import { BOSS_TILE_ID } from "../shared/map.ts";
import type { Action, Game } from "../shared/types.ts";
function setup(node = 1, visitor = false) {
  const game = createGame([
    { id: "p0", name: "Alice", job: "knight", bot: false },
    { id: "p1", name: "Bob", job: "mage", bot: false },
  ], 1000);
  game.players[0].pos = node;
  game.players[0].coins = 2000;
  game.towns[node] = { owner: visitor ? "p1" : "p0", level: 2 };
  game.phase = "encounter";
  return game;
}
function service(game: Game, service: string, target?: number, user = "p0") {
  act(game, user, { type: "townService", service, target } as Action, 1001, () => 0.5);
}
function unchanged(game: Game, run: () => void) {
  const before = structuredClone(game);
  assert.throws(run);
  assert.deepEqual(game, before);
}
test("town equipment services apply owner prices and visitor toll atomically", () => {
  for (const [node, id, equipment] of [[1, "armor", "armor"], [25, "weapon", "weapon"]] as const) {
    const own = setup(node);
    service(own, id);
    assert.equal(own.players[0][equipment], 1);
    assert.equal(own.players[0].coins, 1920);
    assert.equal(own.phase, "end");
    unchanged(own, () => service(own, id));
    const visit = setup(node, true);
    service(visit, id);
    assert.equal(visit.players[0].coins, 1750);
    assert.equal(visit.players[1].coins, 390);
    assert.equal(visit.players[0][equipment], 1);
    act(visit, "p0", { type: "end" }, 1002, () => 0.5);
    assert.equal(visit.players[1].coins, 390);
  }
});
test("moon village heals fully while flower town supplies an item and healing", () => {
  const moon = setup(9);
  moon.players[0].hp = 10;
  service(moon, "heal");
  assert.equal(moon.players[0].hp, maxHp(moon.players[0]));
  assert.equal(moon.players[0].coins, 1970);
  const flower = setup(21);
  flower.players[0].hp = 50;
  service(flower, "supplies");
  assert.equal(flower.players[0].hp, 75);
  assert.deepEqual(flower.players[0].items, ["potion"]);
  assert.equal(flower.players[0].coins, 1955);
});
test("amber market offers each existing item at its quoted owner discount", () => {
  for (const [item, cost] of [["potion", 33], ["dice", 55], ["curse", 48]] as const) {
    const game = setup(13);
    service(game, item);
    assert.deepEqual(game.players[0].items, [item]);
    assert.equal(game.players[0].coins, 2000 - cost);
  }
});
test("ferry moves to exactly the offered ports and finishes without a landing toll", () => {
  for (const target of [13, 25]) {
    const game = setup(5, true);
    game.towns[target] = { owner: "p1", level: 3 };
    service(game, "ferry", target);
    assert.equal(game.players[0].pos, target);
    assert.equal(game.players[0].coins, 1830);
    assert.equal(game.players[1].coins, 390);
    assert.equal(game.phase, "end");
    act(game, "p0", { type: "end" }, 1002, () => 0.5);
    assert.equal(game.players[1].coins, 390);
  }
  for (const target of [undefined, 5, BOSS_TILE_ID, -1, 13.5]) {
    const game = setup(5);
    unchanged(game, () => service(game, "ferry", target));
  }
});
test("observatory awards XP through level progression and is limited per player round", () => {
  const game = setup(29);
  const player = game.players[0];
  player.xp = 2;
  service(game, "study");
  assert.equal(player.level, 2);
  assert.equal(player.xp, 1);
  assert.equal(player.coins, 1940);
  game.phase = "encounter";
  unchanged(game, () => service(game, "study"));
  game.round++;
  service(game, "study");
  assert.equal(player.xp, 3);
});
test("invalid services and unmet requirements preserve every balance and state", () => {
  const cases = [
    (g: Game) => { g.players[0].coins = 0; },
    (g: Game) => { g.players[0].armor = 3; },
    (g: Game) => { delete g.towns[1]; },
    (g: Game) => { g.cityBoss = { node: 1, level: 2 }; },
    (g: Game) => { g.phase = "roll"; },
  ];
  for (const alter of cases) {
    const game = setup();
    alter(game);
    unchanged(game, () => service(game, "armor"));
  }
  const visitor = setup(1, true);
  visitor.players[0].coins = 200; // enough for service, insufficient for service plus toll
  unchanged(visitor, () => service(visitor, "armor"));
  const bag = setup(13);
  bag.players[0].items = ["potion", "potion", "dice", "curse"];
  unchanged(bag, () => service(bag, "potion"));
  const flower = setup(21);
  flower.players[0].items = [...bag.players[0].items];
  flower.players[0].hp = 1;
  unchanged(flower, () => service(flower, "supplies"));
  const full = setup(9);
  unchanged(full, () => service(full, "heal"));
  const max = setup(29);
  max.players[0].level = 5;
  unchanged(max, () => service(max, "study"));
  const game = setup();
  unchanged(game, () => service(game, "weapon"));
  unchanged(game, () => service(game, "armor", undefined, "p1"));
  for (const id of ["constructor", "__proto__", "toString", "unknown"]) {
    unchanged(game, () => service(game, id));
  }
});
test("mist town grants one ward and rejects stacking without charging", () => {
  const game = setup(17);
  service(game, "ward");
  assert.equal(game.players[0].townWard, true);
  assert.equal(game.players[0].coins, 1965);
  game.phase = "encounter";
  unchanged(game, () => service(game, "ward"));
});
function wardFight(ward = true) {
  const game = setup(17);
  if (ward)
    service(game, "ward");
  game.players[0].pos = 2;
  game.phase = "encounter";
  act(game, "p0", { type: "challenge" }, 1002, () => 0);
  return game;
}
test("ward is consumed at PvE entry and mitigates all damage in that battle", () => {
  const normal = wardFight(false);
  const warded = wardFight();
  assert.equal(warded.players[0].townWard, undefined);
  assert.equal(warded.battle?.townWard, true);
  for (const choice of ["attack", "guard"] as const) {
    act(normal, "p0", { type: "fight", choice }, 1003, () => 0);
    act(warded, "p0", { type: "fight", choice }, 1003, () => 0);
    assert.equal(warded.lastExchange!.attacker.damage, Math.max(1, Math.round(normal.lastExchange!.attacker.damage * 0.8)));
  }
});
test("ward is preserved through PvP and invalid challenge requests", () => {
  const game = setup(17);
  service(game, "ward");
  game.phase = "encounter";
  unchanged(game, () => act(game, "p0", { type: "challenge", target: "missing" }, 1002, () => 0));
  game.players[1].pos = 17;
  act(game, "p0", { type: "challenge", target: "p1" }, 1002, () => 0);
  assert.equal(game.players[0].townWard, true);
  assert.equal(game.battle?.townWard, undefined);
  act(game, "p0", { type: "fight", choice: "attack" }, 1003, () => 0);
  act(game, "p1", { type: "fight", choice: "attack" }, 1004, () => 0);
  assert.equal(game.players[0].townWard, true);
});
test("a used ward is cleared for victory, knockout, retreat, three rounds and timeout", () => {
  for (const exit of ["victory", "knockout", "retreat", "rounds", "timeout"]) {
    const game = wardFight();
    if (exit === "victory")
      game.battle!.hp = 1;
    if (exit === "knockout")
      game.players[0].hp = 1;
    if (exit === "rounds")
      game.battle!.hp = 999;
    if (exit === "timeout") {
      advanceTimeout(game, game.deadline, () => 0);
    }
    else {
      act(game, "p0", { type: "fight", choice: "attack" }, 1003, () => 0);
      if (exit === "retreat")
        act(game, "p0", { type: "retreat" }, 1004, () => 0);
      if (exit === "rounds") {
        act(game, "p0", { type: "fight", choice: "guard" }, 1004, () => 0);
        act(game, "p0", { type: "fight", choice: "guard" }, 1005, () => 0);
      }
    }
    assert.equal(game.battle, undefined, exit);
    assert.equal(game.players[0].townWard, undefined, exit);
  }
});
test("bots choose useful town services and can finish the turn afterwards", () => {
  const game = setup(9);
  game.players[0].bot = true;
  game.players[0].hp = 20;
  autoAction(game, 1002, () => 0.5);
  assert.equal(game.players[0].hp, maxHp(game.players[0]));
  assert.equal(game.phase, "end");
  autoAction(game, 1003, () => 0.5);
  assert.equal(game.turn, 1);
  const study = setup(29);
  study.players[0].xp = 2;
  autoAction(study, 1002, () => 0.5);
  assert.equal(study.players[0].level, 2);
});
