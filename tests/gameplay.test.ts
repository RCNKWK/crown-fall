import { test } from "node:test";
import assert from "node:assert/strict";
import { act, createGame, maxHp, autoAction } from "../shared/rules.ts";
import { skillPoints } from "../shared/skills.ts";
import { expireSabotage, triggerRouteTraps, divertTownIncome } from "../shared/sabotage.ts";
import type { Action, Game, Job } from "../shared/types.ts";
const seats = (job: Job = "knight") => [
  { id: "a", name: "Alice", job, bot: false },
  { id: "b", name: "Bob", job: "mage" as const, bot: false },
];
function game(roll = 0) { return createGame(seats(), 1000, () => roll); }
function action(g: Game, command: unknown, id = "a") { act(g, id, command as Action, 1001, () => 0); }
function unchanged(g: Game, command: unknown) {
  const before = structuredClone(g);
  assert.throws(() => action(g, command));
  assert.deepEqual(g, before);
}
function winPve(g: Game, node: number, round = g.round) {
  g.phase = "encounter";
  g.turn = 0;
  g.round = round;
  g.players[0].pos = node;
  g.players[0].hp = maxHp(g.players[0]);
  action(g, { type: "challenge" });
  g.battle!.hp = 1;
  action(g, { type: "fight", choice: "attack" });
}
test("secret quests are assigned from the server RNG and capture distinct districts once", () => {
  const g = game();
  assert.equal(g.players[0].secretQuest?.id, "conquer");
  winPve(g, 1);
  winPve(g, 5);
  assert.equal(g.players[0].secretQuest?.districts.length, 1);
  winPve(g, 9);
  winPve(g, 17);
  assert.equal(g.players[0].secretQuest?.completed, true);
  assert.equal(g.players[0].coins, 300 + 4 * 80 + 240);
  assert.equal(g.players[0].sigils, 1);
  winPve(g, 25);
  assert.equal(g.players[0].coins, 300 + 5 * 80 + 240);
});
test("hunter quest rewards three species with gear and a spendable extra skill point", () => {
  const g = game(0.4);
  assert.equal(g.players[0].secretQuest?.id, "hunter");
  winPve(g, 2, 1);
  winPve(g, 3, 1);
  assert.equal(g.players[0].secretQuest?.species.length, 1);
  winPve(g, 2, 6);
  winPve(g, 10, 11);
  const player = g.players[0];
  assert.equal(player.secretQuest?.completed, true);
  assert.equal(player.weapon, 1);
  assert.equal(player.bonusSkillPoints, 1);
  assert.equal(skillPoints(player), player.level);
  g.phase = "roll";
  action(g, { type: "upgradeSkill", skill: 0 });
  assert.equal(skillPoints(player), player.level - 1);
});
test("duelist secret quest completes for the actual winning side and pays once", () => {
  const g = game(0.9);
  g.phase = "encounter";
  g.players[0].pos = g.players[1].pos = 2;
  g.players[1].hp = 1;
  action(g, { type: "challenge", target: "b" });
  action(g, { type: "fight", choice: "attack" });
  assert.equal(g.players[0].secretQuest?.completed, undefined);
  action(g, { type: "fight", choice: "guard" }, "b");
  assert.equal(g.players[0].secretQuest?.completed, true);
  assert.equal(g.players[0].coins, 565);
  assert.equal(g.players[0].bonusSkillPoints, 1);
  unchanged(g, { type: "fight", choice: "attack" });
});
test("legacy players with no secret quest keep normal capture rewards", () => {
  const g = game();
  delete g.players[0].secretQuest;
  winPve(g, 1);
  assert.equal(g.players[0].coins, 380);
  assert.equal(g.players[0].bonusSkillPoints, undefined);
});
test("weapon and armor attributes occupy separate slots with atomic replacement prices", () => {
  const g = game();
  const p = g.players[0];
  g.phase = "shop";
  p.coins = 1000;
  unchanged(g, { type: "buyEnchantment", slot: "weapon", effect: "leech" });
  p.weapon = 1;
  p.armor = 1;
  action(g, { type: "buyEnchantment", slot: "weapon", effect: "leech" });
  action(g, { type: "buyEnchantment", slot: "armor", effect: "thorns" });
  assert.equal(p.weaponEffect, "leech");
  assert.equal(p.armorEffect, "thorns");
  assert.equal(p.coins, 640);
  unchanged(g, { type: "buyEnchantment", slot: "armor", effect: "thorns" });
  unchanged(g, { type: "buyEnchantment", slot: "weapon", effect: "constructor" });
  p.coins = 179;
  unchanged(g, { type: "buyEnchantment", slot: "weapon", effect: "piercing" });
});
test("leech heals from actual direct damage and never from overkill", () => {
  const g = game();
  const p = g.players[0];
  p.weaponEffect = "leech";
  p.hp = 50;
  p.pos = 2;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  action(g, { type: "fight", choice: "attack" });
  assert.equal(p.hp, 46);
  assert.equal(g.lastExchange!.attacker.healing, 4);
  const kill = game();
  const q = kill.players[0];
  q.weaponEffect = "leech";
  q.hp = 50;
  q.pos = 2;
  kill.phase = "encounter";
  action(kill, { type: "challenge" });
  kill.battle!.hp = 1;
  action(kill, { type: "fight", choice: "attack" });
  assert.equal(q.hp, 50);
  assert.equal(kill.lastExchange!.attacker.healing, 0);
});
test("thorns can end PvE with both fallen without level-up reviving the player", () => {
  const g = game();
  const p = g.players[0];
  p.armorEffect = "thorns";
  p.hp = 8;
  p.xp = 1;
  p.pos = 2;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  g.battle!.hp = 17;
  action(g, { type: "fight", choice: "attack" });
  assert.equal(g.lastExchange!.defender.reflectedDamage, 1);
  assert.equal(g.lastExchange!.defender.hpAfter, 0);
  assert.equal(p.hp, 0);
  assert.equal(p.recoveryTurns, 1);
  assert.equal(p.level, 2);
  assert.equal(g.phase, "end");
  assert.equal(p.coins, 329);
});
test("simultaneous PvP reflection is non-recursive and can produce a draw", () => {
  const g = game();
  const [a, b] = g.players;
  a.armorEffect = b.armorEffect = "thorns";
  a.hp = b.hp = 18;
  a.pos = b.pos = 2;
  g.phase = "encounter";
  action(g, { type: "challenge", target: "b" });
  action(g, { type: "fight", choice: "attack" });
  action(g, { type: "fight", choice: "attack" }, "b");
  assert.equal(a.hp, 0);
  assert.equal(b.hp, 0);
  assert.equal(g.lastExchange!.attacker.reflectedDamage, 2);
  assert.equal(g.lastExchange!.defender.reflectedDamage, 2);
  assert.match(g.lastExchange!.result!, /เสมอ/);
});
test("route traps trigger on passed tiles once and leave nonlethal damage with an author", () => {
  const g = game();
  const [a, b] = g.players;
  a.items = ["trap"];
  action(g, { type: "item", item: "trap", node: 1 });
  assert.equal(a.items.length, 0);
  assert.equal(g.traps?.[0].by, "a");
  g.turn = 1;
  g.usedItem = false;
  g.phase = "move";
  g.dice = 2;
  g.destinations = [2];
  action(g, { type: "move", node: 2 }, "b");
  assert.equal(b.hp, 53);
  assert.equal(b.slow, 1);
  assert.equal(g.traps?.length, 0);
  assert.equal(g.lastSabotageEvent?.actor, "a");
  assert.equal(g.lastSabotageEvent?.target, "b");
  assert.match(g.lastSabotageEvent!.message, /Alice.*Bob/);
});
test("wards counter a trap or an income heist without consuming unrelated resources", () => {
  const g = game();
  g.players[0].items = ["ward"];
  action(g, { type: "item", item: "ward" });
  assert.equal(g.players[0].prankShield, true);
  g.turn = 1;
  g.phase = "roll";
  g.usedItem = false;
  g.players[1].items = ["heist"];
  g.towns[1] = { owner: "a", level: 3 };
  action(g, { type: "item", item: "heist", target: "a" }, "b");
  assert.equal(g.players[0].prankShield, undefined);
  assert.equal(g.incomeHeists?.length ?? 0, 0);
  assert.match(g.lastSabotageEvent!.message, /โล่กันแกล้ง/);
});
test("a shop seal denies only the next rival visit and a ward can bypass it", () => {
  for (const shield of [false, true]) {
    const g = game();
    g.players[0].items = ["seal"];
    action(g, { type: "item", item: "seal", node: 4 });
    g.turn = 1;
    g.phase = "move";
    g.dice = 1;
    g.destinations = [4];
    g.players[1].pos = 3;
    if (shield)
      g.players[1].prankShield = true;
    action(g, { type: "move", node: 4 }, "b");
    assert.equal(g.phase, shield ? "shop" : "end");
    assert.equal(g.shopSeals?.length, 0);
    assert.equal(g.players[1].prankShield, undefined);
  }
});
test("heists divert actual next-round income once and respect the 100 coin cap", () => {
  const g = game();
  g.players[0].items = ["heist"];
  g.towns[1] = { owner: "b", level: 3 };
  g.towns[5] = { owner: "b", level: 3 };
  action(g, { type: "item", item: "heist", target: "b" });
  g.turn = 1;
  g.phase = "end";
  act(g, "b", { type: "end" }, 1002, () => 0.5);
  assert.equal(g.players[0].coins, 400);
  assert.equal(g.players[1].coins, 470);
  assert.equal(g.incomeHeists?.length, 0);
  g.turn = 1;
  g.phase = "end";
  act(g, "b", { type: "end" }, 1003, () => 0.5);
  assert.equal(g.players[0].coins, 400);
  assert.equal(g.players[1].coins, 740);
});
test("dispel clears placed sabotage or the player's pending curse and heist", () => {
  const g = game();
  g.players[0].items = ["trap"];
  action(g, { type: "item", item: "trap", node: 2 });
  g.usedItem = false;
  g.players[0].items = ["dispel"];
  action(g, { type: "item", item: "dispel", node: 2 });
  assert.equal(g.traps?.length, 0);
  g.usedItem = false;
  g.players[0].items = ["dispel"];
  g.players[0].slow = 2;
  g.incomeHeists = [{ victim: "a", thief: "b" }];
  action(g, { type: "item", item: "dispel", target: "a" });
  assert.equal(g.players[0].slow, 0);
  assert.equal(g.incomeHeists.length, 0);
});
test("invalid sabotage targets preserve the inventory and an unused-item turn", () => {
  for (const [item, command] of [
    ["trap", { node: 0 }], ["seal", { node: 1 }], ["heist", { target: "a" }],
    ["dispel", { node: 2 }], ["trap", { node: 35 }],
  ] as const) {
    const g = game();
    g.players[0].items = [item];
    unchanged(g, { type: "item", item, ...command });
  }
});
test("comeback contracts require a real wealth gap and expire at round R plus three", () => {
  const g = game();
  g.players[0].coins = 100;
  g.players[1].coins = 1000;
  unchanged(g, { type: "acceptContract", kind: "bounty" });
  g.round = 3;
  action(g, { type: "acceptContract", kind: "bounty" });
  assert.equal(g.players[0].comebackContract?.target, "b");
  assert.equal(g.players[0].comebackContract?.expiresRound, 6);
  unchanged(g, { type: "acceptContract", kind: "bounty" });
  g.round = 6;
  action(g, { type: "acceptContract", kind: "bounty" });
  assert.equal(g.players[0].comebackContract?.expiresRound, 9);
  const rich = game();
  rich.round = 3;
  unchanged(rich, { type: "acceptContract", kind: "bounty" });
});
test("the bounty rewards beating the accepted leader once alongside the secret quest", () => {
  const g = game(0.9);
  g.round = 3;
  g.players[0].coins = 100;
  g.players[1].coins = 1000;
  action(g, { type: "acceptContract", kind: "bounty" });
  g.players[0].pos = g.players[1].pos = 2;
  g.players[1].hp = 1;
  g.phase = "encounter";
  action(g, { type: "challenge", target: "b" });
  action(g, { type: "fight", choice: "attack" });
  action(g, { type: "fight", choice: "guard" }, "b");
  assert.equal(g.players[0].coins, 100 + 150 + 220 + 300);
  assert.equal(g.players[0].comebackClaimed, true);
  assert.equal(g.players[0].sigils, 1);
  g.phase = "roll";
  unchanged(g, { type: "acceptContract", kind: "bounty" });
});
test("risky hunts bind the current city boss and grant their reward on victory", () => {
  const g = game();
  g.round = 3;
  g.players[0].coins = 100;
  g.players[1].coins = 1000;
  unchanged(g, { type: "acceptContract", kind: "hunt" });
  g.cityBoss = { node: 1, level: 2 };
  action(g, { type: "acceptContract", kind: "hunt" });
  winPve(g, 1);
  assert.equal(g.players[0].coins, 100 + 140 + 350);
  assert.equal(g.players[0].bonusSkillPoints, 1);
  assert.equal(g.players[0].comebackClaimed, true);
});
test("an expired bounty never pays even if its target is defeated later", () => {
  const g = game();
  g.round = 3;
  g.players[0].coins = 100;
  g.players[1].coins = 1000;
  action(g, { type: "acceptContract", kind: "bounty" });
  g.round = 6;
  g.players[0].pos = g.players[1].pos = 2;
  g.players[1].hp = 1;
  g.phase = "encounter";
  action(g, { type: "challenge", target: "b" });
  action(g, { type: "fight", choice: "attack" });
  action(g, { type: "fight", choice: "guard" }, "b");
  assert.equal(g.players[0].coins, 250);
  assert.equal(g.players[0].comebackClaimed, undefined);
});
test("guard reflection persists enemy HP through retreat and the next challenge", () => {
  const g = game();
  const p = g.players[0];
  p.armorEffect = "thorns";
  p.pos = 2;
  g.phase = "encounter";
  action(g, { type: "challenge" });
  g.battle!.attack = 47;
  action(g, { type: "fight", choice: "guard" });
  assert.equal(g.battle!.hp, 48);
  assert.equal(g.wounded[2]?.hp, 48);
  action(g, { type: "retreat" });
  g.phase = "encounter";
  action(g, { type: "challenge" });
  assert.equal(g.battle!.hp, 48);
});
test("route wards absorb one rival trap while own traps and one HP remain safe", () => {
  const g = game();
  const p = g.players[0];
  p.hp = 1;
  p.prankShield = true;
  g.traps = [{ node: 1, by: "a", expiresRound: 3 }, { node: 2, by: "b", expiresRound: 3 }, { node: 3, by: "b", expiresRound: 3 }];
  triggerRouteTraps(g, p, [1, 2, 3]);
  assert.equal(p.hp, 1);
  assert.equal(p.slow, 1);
  assert.equal(p.prankShield, undefined);
  assert.deepEqual(g.traps, [{ node: 1, by: "a", expiresRound: 3 }]);
});
test("placed sabotage expires exactly when round R plus two begins", () => {
  const g = game();
  const p = g.players[0];
  p.items = ["trap", "seal"];
  action(g, { type: "item", item: "trap", node: 2 });
  g.usedItem = false;
  action(g, { type: "item", item: "seal", node: 4 });
  g.round = 2;
  expireSabotage(g);
  assert.equal(g.traps?.length, 1);
  assert.equal(g.shopSeals?.length, 1);
  g.round = 3;
  expireSabotage(g);
  assert.equal(g.traps?.length, 0);
  assert.equal(g.shopSeals?.length, 0);
});
test("income heists pay zero after the victim loses all cities and consume the order", () => {
  const g = game();
  g.incomeHeists = [{ victim: "b", thief: "a" }];
  assert.equal(divertTownIncome(g, g.players[1], 0), 0);
  assert.equal(g.players[0].coins, 300);
  assert.equal(g.incomeHeists.length, 0);
});
test("duplicate heists and unneeded protection preserve resources", () => {
  const g = game();
  const p = g.players[0];
  p.items = ["heist", "ward", "dispel"];
  g.towns[1] = { owner: "b", level: 1 };
  g.incomeHeists = [{ victim: "b", thief: "a" }];
  unchanged(g, { type: "item", item: "heist", target: "b" });
  p.prankShield = true;
  unchanged(g, { type: "item", item: "ward" });
  unchanged(g, { type: "item", item: "dispel", target: "a" });
});
test("bots accept eligible contracts and use protective items through authoritative actions", () => {
  const g = game();
  g.round = 3;
  g.players[0].coins = 100;
  g.players[1].coins = 1000;
  g.players[0].items = ["ward"];
  g.players[0].weapon = 1;
  for (let i = 0; i < 4 && g.phase === "roll"; i++)
    autoAction(g, 1001, () => 0);
  assert.equal(g.players[0].comebackContract?.kind, "bounty");
  assert.equal(g.players[0].prankShield, true);
  assert.equal(g.players[0].items.length, 0);
});
test("bots never pursue a bounty duel on the final boss tile", () => {
  const g = game();
  const p = g.players[0];
  g.phase = "encounter";
  p.pos = g.players[1].pos = 35;
  p.level = 3;
  p.sigils = 1;
  p.weapon = 1;
  p.hp = maxHp(p);
  p.comebackContract = { kind: "bounty", target: "b", expiresRound: 4 };
  autoAction(g, 1001, () => 0);
  assert.equal(g.battle?.kind, "boss");
});
