import { test } from "node:test";
import assert from "node:assert/strict";
import { act, createGame, maxHp, wealth } from "../shared/rules.ts";
import { canChallengeBoss, monsterIntent } from "../shared/encounters.ts";
import { BOSS_TILE_ID } from "../shared/map.ts";
import type { Action, Game, Job } from "../shared/types.ts";
function game(job: Job = "knight") {
  return createGame([{ id: "a", name: "A", job, bot: false }, { id: "b", name: "B", job: "mage", bot: false }], 1000);
}
function action(g: Game, command: unknown, who = "a") {
  act(g, who, command as Action, 1001, () => 0);
}
function fight(g: Game, node = 2) {
  g.players[0].pos = node;
  g.phase = "encounter";
  action(g, { type: "challenge" });
}
function unchanged(g: Game, command: unknown) {
  const before = structuredClone(g);
  assert.throws(() => action(g, command));
  assert.deepEqual(g, before);
}
test("job path unlocks at level three exactly once without spending skill points", () => {
  const g = game();
  unchanged(g, { type: "choosePath", path: 0 });
  g.players[0].level = 3;
  unchanged(g, { type: "choosePath", path: 4 });
  action(g, { type: "choosePath", path: 0 });
  assert.equal(g.players[0].jobPath, 0);
  assert.deepEqual(g.players[0].skillRanks, [1, 1]);
  unchanged(g, { type: "choosePath", path: 1 });
});
test("knight and gunslinger can prime their next strike by guarding", () => {
  for (const job of ["knight", "monk", "gunslinger"] as const) {
    const normal = game(job);
    fight(normal);
    action(normal, { type: "fight", choice: "attack" });
    const primed = game(job);
    fight(primed);
    action(primed, { type: "fight", choice: "guard" });
    action(primed, { type: "fight", choice: "attack" });
    assert.ok(primed.lastExchange!.defender.damage > normal.lastExchange!.defender.damage, job);
  }
});
test("berserker missing health raises damage while healing classes use guard tactically", () => {
  const healthy = game("berserker");
  fight(healthy);
  action(healthy, { type: "fight", choice: "attack" });
  const hurt = game("berserker");
  hurt.players[0].hp = 20;
  fight(hurt);
  action(hurt, { type: "fight", choice: "attack" });
  assert.ok(hurt.lastExchange!.defender.damage > healthy.lastExchange!.defender.damage);
  for (const job of ["paladin", "cleric"] as const) {
    const g = game(job);
    g.players[0].hp = 30;
    fight(g);
    action(g, { type: "fight", choice: "guard" });
    assert.ok(g.players[0].hp > 30, job);
  }
});
test("warlock pays a nonlethal offering and job paths affect real combat", () => {
  const g = game("warlock");
  g.players[0].hp = 40;
  fight(g);
  action(g, { type: "fight", choice: "skill", skill: 0 });
  assert.equal(g.players[0].hp,21);
  assert.equal(g.battle!.enemyJobState!.curse,1);
  const path = game();
  path.players[0].level = 3;
  action(path, { type: "choosePath", path: 0 });
  fight(path);
  const base = game();
  base.players[0].level = 3;
  fight(base);
  action(path, { type: "fight", choice: "guard" });
  action(path, { type: "fight", choice: "skill", skill: 0 });
  assert.equal(path.battle!.jobStates!.a.resolve,1);
  assert.equal(path.battle!.jobStates!.a.recovery![0],0);
});
test("relic purchases validate funds, replace the equipped relic and value one slot", () => {
  const g = game();
  g.phase = "shop";
  action(g, { type: "buyRelic", relic: "vampiric" });
  assert.equal(g.players[0].relic, "vampiric");
  assert.equal(g.players[0].coins, 80);
  assert.equal(wealth(g, g.players[0]), 300);
  unchanged(g, { type: "buyRelic", relic: "vampiric" });
  unchanged(g, { type: "buyRelic", relic: "guardian" });
  g.players[0].coins = 500;
  action(g, { type: "buyRelic", relic: "guardian" });
  assert.equal(g.players[0].relic, "guardian");
  assert.equal(wealth(g, g.players[0]), 500);
  for (const relic of ["constructor", "__proto__", "unknown"])
    unchanged(g, { type: "buyRelic", relic });
});
test("wayfarer discounts both ordinary tolls and the service transaction", () => {
  for (const type of ["pay", "end", "townService"]) {
    const g = game();
    g.phase = "shop";
    action(g, { type: "buyRelic", relic: "wayfarer" });
    g.players[0].coins = 1000;
    g.players[0].pos = 1;
    g.towns[1] = { owner: "b", level: 2 };
    g.phase = "encounter";
    action(g, type === "townService" ? { type, service: "armor" } : { type });
    assert.equal(g.players[1].coins, 363, type);
    assert.equal(g.players[0].coins, type === "townService" ? 777 : 937, type);
  }
});
test("offensive and defensive relic effects resolve through normal combat", () => {
  const life = game();
  life.phase = "shop";
  action(life, { type: "buyRelic", relic: "vampiric" });
  life.players[0].hp = 50;
  fight(life);
  action(life, { type: "fight", choice: "attack" });
  assert.equal(life.players[0].hp, 47);
  const shield = game();
  shield.phase = "shop";
  action(shield, { type: "buyRelic", relic: "guardian" });
  fight(shield);
  action(shield, { type: "fight", choice: "attack" });
  assert.equal(shield.lastExchange!.attacker.damage, 7);
});
function duel(left: string, right: string) {
  const g = game();
  g.players[0].pos = g.players[1].pos = 2;
  g.phase = "encounter";
  action(g, { type: "challenge", target: "b" });
  action(g, { type: "fight", choice: left });
  assert.equal(g.lastExchange, undefined);
  action(g, { type: "fight", choice: right }, "b");
  return g;
}
test("break beats guard, while ordinary attacks punish a failed break", () => {
  const guarded = duel("attack", "guard");
  const broken = duel("break", "guard");
  assert.ok(broken.lastExchange!.defender.damage > guarded.lastExchange!.defender.damage * 2);
  assert.match(broken.lastExchange!.result ?? "", /เจาะการ์ด/);
  const ordinary = duel("attack", "attack");
  const failed = duel("break", "attack");
  assert.ok(failed.lastExchange!.defender.damage < ordinary.lastExchange!.defender.damage);
  assert.ok(failed.lastExchange!.attacker.damage > ordinary.lastExchange!.attacker.damage);
});
test("golem intent performs an actual guarded exchange that break can exploit", () => {
  const normal = game();
  normal.round = 11;
  fight(normal, 10);
  assert.equal(normal.battle!.intent?.stance, "guard");
  action(normal, { type: "fight", choice: "attack" });
  assert.equal(normal.lastExchange!.attacker.damage, 0);
  const broken = game();
  broken.round = 11;
  fight(broken, 10);
  action(broken, { type: "fight", choice: "break" });
  assert.ok(broken.lastExchange!.defender.damage > normal.lastExchange!.defender.damage);
});
test("new challengers need a sigil and earn their first after three monster wins", () => {
  const g = game();
  const player = g.players[0];
  player.level = 3;
  assert.equal(canChallengeBoss(player), false);
  for (let win = 1; win <= 3; win++) {
    fight(g);
    g.battle!.hp = 1;
    action(g, { type: "fight", choice: "attack" });
    assert.equal(player.sigils, win === 3 ? 1 : 0);
  }
  assert.equal(canChallengeBoss(player), true);
  const legacy = { ...player };
  delete legacy.sigils;
  assert.equal(canChallengeBoss(legacy), true);
});
test("boss contributions pay only actual HP removed and reject a replay", () => {
  const g = game();
  const player = g.players[0];
  player.level = 5;
  player.sigils = 1;
  player.weapon = 3;
  player.pos = BOSS_TILE_ID;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  g.battle!.hp = 7;
  const coins = player.coins;
  action(g, { type: "fight", choice: "attack" });
  assert.equal(g.bossDamage!.a, 7);
  assert.equal(player.coins, coins + 7 + 350);
  assert.equal(g.bossWinner, "a");
  unchanged(g, { type: "fight", choice: "attack" });
});
test("dragon phases retain HP between attempts and change the announced real action", () => {
  const g = game();
  const player = g.players[0];
  player.level = 3;
  player.sigils = 1;
  player.pos = BOSS_TILE_ID;
  g.phase = "encounter";
  g.wounded[BOSS_TILE_ID] = { kind: "boss", name: "ราชามังกร", art: "dragon", hp: 150, maxHp: 280, attack: 36, defense: 14 };
  action(g, { type: "challenge" });
  assert.equal(g.battle!.hp, 150);
  assert.equal(g.battle!.intent?.stance, "guard");
  const rage = monsterIntent("dragon", 0, 80, 280);
  assert.equal(rage?.bonus, 20);
  assert.match(rage!.label, /คลุ้มคลั่ง/);
});
test("mage, assassin and druid passives change their actual opening exchange", () => {
  const mage = game("mage");
  fight(mage);
  action(mage, { type: "fight", choice: "skill", skill: 0 });
  assert.equal(mage.lastExchange!.defender.damage, 25);
  assert.equal(mage.battle!.enemyJobState!.burn!.turns,2);
  const assassin = game("assassin");
  fight(assassin);
  action(assassin, { type: "fight", choice: "attack" });
  assert.equal(assassin.lastExchange!.defender.damage, 19);
  const druid = game("druid");
  druid.players[0].hp = 40;
  fight(druid);
  action(druid, { type: "fight", choice: "skill", skill: 0 });
  assert.equal(druid.players[0].hp, 33);
  assert.equal(druid.battle!.jobStates!.a.form,"bear");
});
test("prepared strikes survive a pause and guard healing respects maximum HP", () => {
  const g = game();
  fight(g);
  action(g, { type: "fight", choice: "guard" });
  action(g, { type: "retreat" });
  action(g, { type: "end" });
  g.phase = "end";
  action(g, { type: "end" }, "b");
  assert.equal(g.battle!.prepared?.a, true);
  const healer = game("cleric");
  fight(healer);
  action(healer, { type: "fight", choice: "guard" });
  assert.ok(healer.players[0].hp <= maxHp(healer.players[0]));
});
test("all job paths remain available only in their player's pre-roll turn", () => {
  for (const job of ["knight", "mage", "ranger", "berserker", "paladin", "assassin", "monk", "cleric", "druid", "gunslinger", "warlock"] as const) {
    for (const path of [0, 1] as const) {
      const g = game(job);
      g.players[0].level = 3;
      action(g, { type: "choosePath", path });
      assert.equal(g.players[0].jobPath, path);
      assert.equal(g.phase, "roll");
    }
  }
  const wrong = game();
  wrong.players[0].level = 3;
  wrong.phase = "shop";
  unchanged(wrong, { type: "choosePath", path: 0 });
});
test("a finishing guard break preserves tactical feedback with its victory outcome", () => {
  const g = game();
  g.round = 11;
  fight(g, 10);
  g.battle!.hp = 1;
  action(g, { type: "fight", choice: "break" });
  assert.equal(g.phase, "end");
  assert.match(g.lastExchange!.result!, /ชนะการต่อสู้/);
  assert.match(g.lastExchange!.result!, /เจาะการ์ด/);
});
