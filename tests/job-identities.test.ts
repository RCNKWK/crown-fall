import { test } from "node:test";
import assert from "node:assert/strict";
import { act, createGame, maxHp, autoFight } from "../shared/rules.ts";
import type { Game, Job, FightChoice } from "../shared/types.ts";
function arena(job: Job, other: Job = "knight") {
  const g = createGame([{ id: "a", name: "A", job, bot: false }, { id: "b", name: "B", job: other, bot: false }], 1000);
  for (const p of g.players) {
    p.level = 3;
    p.hp = maxHp(p);
    p.pos = 2;
  }
  g.phase = "encounter";
  act(g, "a", { type: "challenge", target: "b" }, 1001, () => 0);
  return g;
}
function exchange(g: Game, left: FightChoice, skill?: 0 | 1, right: FightChoice = "attack") {
  act(g, "a", { type: "fight", choice: left, skill }, 1002, () => 0);
  act(g, "b", { type: "fight", choice: right }, 1003, () => 0);
}
// Each assertion fails if the relevant mechanic is removed from actual settlement.
test("knight guards to bank resolve and spends it on a counterstrike", () => {
  const g = arena("knight");
  exchange(g, "guard");
  assert.equal(g.battle!.jobStates!.a.resolve, 1);
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.a.resolve, 0);
  assert.match(g.lastExchange!.result!, /พลังโล่/);
});
test("mage's frost consumes fire for a steam combo", () => {
  const g = arena("mage");
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.b.burn!.turns, 2);
  exchange(g, "skill", 1);
  assert.equal(g.battle!.jobStates!.b.burn, undefined);
  assert.match(g.lastExchange!.result!, /ไอน้ำ/);
});
test("ranger snare is countered by guarding and triggered by an attack", () => {
  const g = arena("ranger");
  exchange(g, "skill", 0);
  exchange(g, "attack");
  assert.match(g.lastExchange!.result!, /กับดักทำงาน/);
  const h = arena("ranger");
  exchange(h, "skill", 0);
  exchange(h, "attack", undefined, "guard");
  assert.match(h.lastExchange!.result!, /ปลดกับดัก/);
});
test("berserker gains fury from taking damage and consumes it to recover", () => {
  const g = arena("berserker");
  exchange(g, "attack");
  assert.ok((g.battle!.jobStates!.a.fury ?? 0) > 0);
  exchange(g, "skill", 1);
  assert.match(g.lastExchange!.result!, /ระบายโทสะ/);
  assert.ok(g.lastExchange!.attacker.healing! > 0);
});
test("paladin's vow rewards an actual guarded attack", () => {
  const g = arena("paladin");
  exchange(g, "skill", 0);
  exchange(g, "guard");
  assert.equal(g.battle!.jobStates!.a.conviction, 2);
  assert.match(g.lastExchange!.result!, /คำสัตย์สำเร็จ/);
});
test("assassin applies poison and execution consumes stacks", () => {
  const g = arena("assassin");
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.b.poison!.stacks, 1);
  exchange(g, "skill", 1);
  assert.equal(g.battle!.jobStates!.b.poison, undefined);
  assert.match(g.lastExchange!.result!, /ปิดบัญชี/);
});
test("monk builds an alternating combo and consumes it with the finisher", () => {
  const g = arena("monk");
  exchange(g, "attack");
  exchange(g, "guard");
  assert.equal(g.battle!.jobStates!.a.combo, 2);
  exchange(g, "skill", 1);
  assert.match(g.lastExchange!.result!, /คอมโบ 2/);
});
test("cleric gains faith and can cleanse poison through a prayer", () => {
  const g = arena("cleric");
  exchange(g, "guard");
  assert.equal(g.battle!.jobStates!.a.faith, 1);
  g.battle!.jobStates!.a.poison = { stacks: 2, turns: 3, potency: 6 };
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.a.poison, undefined);
  assert.match(g.lastExchange!.result!, /ชำระ/);
});
test("druid bear and wolf forms persist and alter following normal attacks", () => {
  const g = arena("druid");
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.a.form, "bear");
  const h = arena("druid");
  exchange(h, "skill", 1);
  assert.equal(h.battle!.jobStates!.a.form, "wolf");
  exchange(g, "attack");
  exchange(h, "attack");
  assert.ok(h.lastExchange!.defender.damage > g.lastExchange!.defender.damage);
  assert.ok(g.lastExchange!.attacker.damage < h.lastExchange!.attacker.damage);
});
test("gunslinger spends ammunition and reloads with guard", () => {
  const g = arena("gunslinger");
  exchange(g, "skill", 1);
  assert.equal(g.battle!.jobStates!.a.ammo, 1);
  exchange(g, "guard");
  assert.equal(g.battle!.jobStates!.a.ammo, 3);
  assert.equal(g.battle!.jobStates!.a.aim, 1);
});
test("warlock pays HP to place a curse then detonates it for healing", () => {
  const g = arena("warlock");
  exchange(g, "skill", 0);
  assert.equal(g.battle!.jobStates!.b.curse, 1);
  exchange(g, "skill", 1);
  assert.equal(g.battle!.jobStates!.b.curse, 0);
  assert.ok(g.lastExchange!.attacker.healing! > 0);
  assert.match(g.lastExchange!.result!, /ระเบิดคำสาป/);
});
test("a locked skill choice consumes no resource until both players confirm", () => {
  const g = arena("gunslinger");
  act(g, "a", { type: "fight", choice: "skill", skill: 1 }, 1002, () => 0);
  assert.equal(g.battle!.jobStates, undefined);
  act(g, "b", { type: "fight", choice: "guard" }, 1003, () => 0);
  assert.equal(g.battle!.jobStates!.a.ammo, 1);
});
test("ammunition and per-slot recovery reject illegal actions without mutations", () => {
  const g = arena("gunslinger");
  exchange(g, "skill", 1);
  const before = structuredClone(g);
  assert.throws(() => act(g, "a", { type: "fight", choice: "skill", skill: 1 }, 1002, () => 0));
  assert.deepEqual(g, before);
  exchange(g, "attack");
  const empty = structuredClone(g);
  assert.throws(() => act(g, "a", { type: "fight", choice: "skill", skill: 0 }, 1002, () => 0));
  assert.deepEqual(g, empty);
});
test("fire damages PvE enemies on later exchanges and guard shortens its duration", () => {
  const g = createGame([{ id: "a", name: "A", job: "mage", bot: false }, { id: "b", name: "B", job: "knight", bot: false }], 1000);
  g.players[0].pos = 2;
  g.phase = "encounter";
  act(g, "a", { type: "challenge" }, 1001, () => 0);
  g.battle!.hp = g.battle!.maxHp = 300;
  act(g, "a", { type: "fight", choice: "skill", skill: 0 }, 1002, () => 0);
  assert.equal(g.battle!.enemyJobState!.burn!.turns, 2);
  const before = g.battle!.hp;
  act(g, "a", { type: "fight", choice: "guard" }, 1003, () => 0);
  assert.equal(g.battle!.hp, before - 6);
  assert.equal(g.lastExchange!.defender.damage, 6);
});
test("guarding removes poison two duration steps at a time", () => {
  const g = arena("assassin");
  exchange(g, "skill", 0);
  exchange(g, "guard", undefined, "guard");
  assert.equal(g.battle!.jobStates!.b.poison!.turns, 1);
  exchange(g, "guard", undefined, "guard");
  assert.equal(g.pendingBattles![0].battle.jobStates!.b.poison, undefined);
});
test("job resources survive a turn boundary, JSON restore, and PvP orientation swap", () => {
  const g = arena("gunslinger");
  exchange(g, "skill", 0);
  exchange(g, "guard");
  exchange(g, "attack");
  assert.equal(g.phase, "end");
  const saved = JSON.parse(JSON.stringify(g)) as Game;
  const state = structuredClone(saved.pendingBattles![0].battle.jobStates!.a);
  act(saved, "a", { type: "end" }, 1004, () => 0);
  assert.equal(saved.turn, 1);
  assert.equal(saved.phase, "combat");
  assert.deepEqual(saved.battle!.jobStates!.a, state);
  assert.equal(saved.battle!.target, "a");
});
test("class effects settle identically regardless of which player locks first", () => {
  const first = arena("mage", "assassin"), second = arena("mage", "assassin");
  for (const [g, order] of [[first, ["a", "b"]], [second, ["b", "a"]]] as const)
    for (const id of order)
      act(g, id, { type: "fight", choice: "skill", skill: 0 }, 1003, () => 0);
  assert.deepEqual(first, second);
});
test("cleric salvation survives one lethal hit and is exhausted on the next", () => {
  const g = arena("cleric");
  exchange(g, "skill", 1, "guard");
  g.players[0].hp = 1;
  exchange(g, "attack");
  assert.ok(g.players[0].hp > 1);
  assert.equal(g.battle!.jobStates!.a.salvation, undefined);
  const before = structuredClone(g);
  assert.throws(() => act(g, "a", { type: "fight", choice: "skill", skill: 1 }, 1003, () => 0));
  assert.deepEqual(g, before);
  g.players[0].hp = 1;
  exchange(g, "attack");
  assert.equal(g.players[0].hp, 0);
  assert.ok(g.players[0].recoveryTurns);
});
test("cleansing defeats an incoming status on the same confirmed exchange", () => {
  const g = arena("cleric", "mage");
  act(g, "a", { type: "fight", choice: "skill", skill: 0 }, 1002, () => 0);
  act(g, "b", { type: "fight", choice: "skill", skill: 0 }, 1003, () => 0);
  assert.equal(g.battle!.jobStates!.a.burn, undefined);
});
test("a new encounter clears class resources while legacy battles initialize lazily", () => {
  const g = arena("gunslinger");
  exchange(g, "skill", 1);
  g.battle!.target = undefined;
  g.battle!.kind = "monster";
  g.battle!.hp = 1;
  act(g, "a", { type: "fight", choice: "attack" }, 1003, () => 0);
  g.players[0].pos = 2;
  g.phase = "encounter";
  act(g, "a", { type: "challenge" }, 1004, () => 0);
  assert.equal(g.battle!.jobStates, undefined);
  g.battle!.hp = g.battle!.maxHp = 300;
  act(g, "a", { type: "fight", choice: "skill", skill: 1 }, 1005, () => 0);
  assert.equal(g.battle!.jobStates!.a.ammo, 1);
});
test("empty-magazine guard break obeys the same ammunition policy as a normal attack", () => {
  const attack = arena("gunslinger"), broken = arena("gunslinger");
  for (const g of [attack, broken])
    exchange(g, "skill", 1);
  exchange(attack, "attack");
  exchange(broken, "attack");
  exchange(attack, "attack");
  exchange(broken, "break");
  assert.ok(broken.lastExchange!.defender.damage <= attack.lastExchange!.defender.damage);
});
test("cleric cleanse removes the power penalties and obsolete messages of current statuses", () => {
  const clean = arena("cleric"), afflicted = arena("cleric");
  exchange(clean, "guard");
  exchange(afflicted, "guard");
  Object.assign(afflicted.battle!.jobStates!.a, { chill: 1, snare: { turns: 1, potency: 12 } });
  exchange(clean, "skill", 0);
  exchange(afflicted, "skill", 0);
  assert.equal(afflicted.lastExchange!.defender.damage, clean.lastExchange!.defender.damage);
  assert.equal(afflicted.lastExchange!.attacker.damage, clean.lastExchange!.attacker.damage);
  assert.doesNotMatch(afflicted.lastExchange!.result!, /กับดักทำงาน|ความเย็นลด/);
});
test("bear damage protection also applies while guarding", () => {
  const bear = arena("druid"), human = arena("druid");
  exchange(bear, "skill", 0);
  exchange(human, "attack");
  exchange(bear, "guard");
  exchange(human, "guard");
  assert.ok(bear.lastExchange!.attacker.damage < human.lastExchange!.attacker.damage);
});
test("paladin cannot fulfill a successful-block oath when its guard is broken", () => {
  const g = arena("paladin");
  exchange(g, "skill", 0);
  exchange(g, "guard", undefined, "break");
  assert.equal(g.battle!.jobStates!.a.conviction ?? 0, 0);
  assert.doesNotMatch(g.lastExchange!.result!, /คำสัตย์สำเร็จ/);
});
test("bots prepare their class resources and exploit a fulfilled oath", () => {
  const knight = arena("knight");
  assert.equal(autoFight(knight.players[0], knight.battle).choice, "guard");
  const paladin = arena("paladin");
  exchange(paladin, "skill", 0);
  assert.equal(autoFight(paladin.players[0], paladin.battle).choice, "guard");
  exchange(paladin, "guard");
  assert.equal(autoFight(paladin.players[0], paladin.battle).skill, 1);
  const monk = arena("monk");
  exchange(monk, "attack");
  assert.equal(autoFight(monk.players[0], monk.battle).choice, "guard");
});

test("a prepared gunslinger aim retains the rank of the skill that created it", () => {
  const trained = arena("gunslinger"), basic = arena("gunslinger");
  trained.players[0].skillRanks = [3, 1];
  exchange(trained, "skill", 0);
  exchange(basic, "skill", 0);
  exchange(trained, "attack");
  exchange(basic, "attack");
  assert.equal(trained.lastExchange!.defender.damage - basic.lastExchange!.defender.damage, 6);
});
