import { test } from "node:test";
import assert from "node:assert/strict";
import { act, createGame, maxHp } from "../shared/rules.ts";
import { pveOpponent } from "../shared/encounters.ts";
import { townServiceOptions } from "../shared/town-services.ts";
import type { Action, Game } from "../shared/types.ts";
const setup = () => createGame([{ id: "a", name: "Alice", job: "knight", bot: false }, { id: "b", name: "Bob", job: "mage", bot: false }], 1000);
const action = (g: Game, a: Action) => act(g, "a", a, 1001, () => 0);
function win(g: Game, node: number) {
  const p = g.players[0];
  p.pos = node;
  p.hp = maxHp(p);
  g.phase = "encounter";
  action(g, { type: "challenge" });
  g.battle!.hp = 1;
  action(g, { type: "fight", choice: "attack" });
}
test("regions change forest opponents and award the exact previewed coins and XP", () => {
  for (const [node, coins, xp] of [[2, 65, 2], [10, 80, 2], [18, 112, 3], [26, 144, 4]]) {
    const g = setup();
    const foe = pveOpponent(g, "monster", node);
    assert.equal(foe.coins, coins);
    assert.equal(foe.xp, xp);
    win(g, node);
    assert.equal(g.players[0].coins, 300 + coins);
    assert.equal(g.players[0].level, xp >= 3 ? 2 : 1);
    assert.equal(g.players[0].xp, xp >= 3 ? xp - 3 : xp);
  }
  const g = setup();
  assert.ok(pveOpponent(g, "monster", 26).attack > pveOpponent(g, "monster", 2).attack);
  assert.equal(pveOpponent(g, "monster", 18).art, "wolf");
  assert.equal(pveOpponent(g, "monster", 26).art, "golem");
});
test("three woodland hunts grant a guardian relic once without replacing equipped gear", () => {
  for (const equipped of [false, true]) {
    const g = setup();
    const p = g.players[0];
    if (equipped)
      p.relic = "wayfarer";
    win(g, 2);
    win(g, 3);
    win(g, 6);
    assert.equal(p.relic, equipped ? "wayfarer" : "guardian");
    assert.equal(p.coins, 300 + 3 * 65 + (equipped ? 80 : 0));
    win(g, 7);
    assert.equal(p.coins, 300 + 4 * 65 + (equipped ? 80 : 0));
  }
});
test("mist enemies curse after direct damage and keep their wounded identity", () => {
  const g = setup();
  const p = g.players[0];
  p.pos = 18;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  const name = g.battle!.name;
  action(g, { type: "fight", choice: "attack" });
  assert.equal(p.slow, 1);
  const hp = g.battle!.hp;
  action(g, { type: "retreat" });
  g.round = 12;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  assert.equal(g.battle!.hp, hp);
  assert.equal(g.battle!.name, name);
});
test("mist treasure scales both prizes and hazards while keeping nonlethal loss", () => {
  const g = setup();
  g.players[0].pos = 16;
  g.phase = "treasure";
  action(g, { type: "openTreasure" });
  // Settlement uses the same authoritative action clock.
  return import("../shared/rules.ts").then(({ advanceTimeout }) => {
    advanceTimeout(g, g.treasureSpin!.endsAt, () => 0);
    assert.equal(g.players[0].coins, 600);
    const bad = setup();
    bad.players[0].pos = 16;
    bad.players[0].hp = 60;
    bad.phase = "treasure";
    act(bad, "a", { type: "openTreasure" }, 1001, () => 0.85);
    advanceTimeout(bad, bad.treasureSpin!.endsAt, () => 0);
    assert.equal(bad.players[0].hp, 20);
  });
});
test("lunar smith offers both equipment slots at authoritative owner prices", () => {
  const g = setup();
  const p = g.players[0];
  p.pos = 25;
  g.phase = "encounter";
  g.towns[25] = { owner: "a", level: 1 };
  const armor = townServiceOptions(g, p).find(o => o.service === "armor");
  assert.equal(armor?.total, 80);
  action(g, { type: "townService", service: "armor" });
  assert.equal(p.armor, 1);
  assert.equal(p.coins, 220);
});
test("amber market also departs by ferry so the trading region has its own shortcut", () => {
  const g = setup();
  const p = g.players[0];
  p.pos = 13;
  g.phase = "encounter";
  g.towns[13] = { owner: "a", level: 1 };
  assert.ok(townServiceOptions(g, p).some(o => o.service === "ferry" && o.target === 5));
  action(g, { type: "townService", service: "ferry", target: 5 });
  assert.equal(p.pos, 5);
  assert.equal(p.coins, 260);
  assert.equal(g.phase, "end");
});
