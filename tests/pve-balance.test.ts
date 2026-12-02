import { test } from "node:test";
import assert from "node:assert/strict";
import { act, createGame, maxHp } from "../shared/rules.ts";
import { canChallengeBoss, encounterRewards, monsterIntent, pveOpponent } from "../shared/encounters.ts";
import { BOSS_TILE_ID } from "../shared/map.ts";
import type { Action, Game } from "../shared/types.ts";
const setup = () => createGame([
  { id: "a", name: "Novice", job: "knight", bot: false },
  { id: "b", name: "Veteran", job: "mage", bot: false },
], 1000);
const command = (game: Game, action: Action, player = "a") => act(game, player, action, 1001, () => 0);
function bossFight(hp = 400) {
  const game = setup();
  const player = game.players[0];
  player.level = 3;
  player.hp = maxHp(player);
  player.armor = 2;
  player.sigils = 1;
  player.pos = BOSS_TILE_ID;
  game.phase = "encounter";
  if (hp < 400)
    game.wounded[BOSS_TILE_ID] = {
      kind: "boss", name: "ราชามังกร", art: "dragon", hp,
      maxHp: 400, attack: 40, defense: 16, reward: { coins: 350, xp: 5 },
    };
  command(game, { type: "challenge" });
  return game;
}
test("a trained player raises room threat for a novice without changing starter balance", () => {
  const game = setup();
  const novice = pveOpponent(game, "monster", 2);
  assert.equal(novice.hp, 50);
  assert.equal(novice.attack, 15);
  assert.equal(novice.defense, 3);
  for (const [level, hp, attack, defense] of [[3, 90, 23, 5], [4, 90, 23, 5], [5, 90, 23, 5]]) {
    game.players[1].level = level;
    const trained = pveOpponent(game, "monster", 2);
    assert.deepEqual([trained.hp, trained.attack, trained.defense], [hp, attack, defense]);
    assert.equal(game.players[0].level, 1);
  }
});
test("regional threat combines with world threat and safely caps veteran monster art", () => {
  const game = setup();
  game.players[1].level = 3;
  const mist = pveOpponent(game, "monster", 18);
  const lunar = pveOpponent(game, "monster", 26);
  assert.deepEqual([mist.hp, mist.attack, mist.defense, mist.art], [130, 32, 8, "golem"]);
  assert.deepEqual([lunar.hp, lunar.attack, lunar.defense, lunar.art], [165, 39, 12, "golem"]);
  game.players[1].level = 5;
  const veteran = pveOpponent(game, "monster", 26);
  assert.deepEqual([veteran.hp, veteran.attack, veteran.defense, veteran.art], [200, 43, 14, "golem"]);
  assert.notEqual(veteran.name, lunar.name);
  game.round = 100;
  assert.equal(pveOpponent(game, "monster", 26).hp, 200);
});
test("round threat increases every five rounds and keeps growing beyond the old tier three cap", () => {
  const game = setup();
  for (const [round, hp] of [[5, 50], [6, 90], [11, 130], [16, 165], [21, 200]]) {
    game.round = round;
    assert.equal(pveOpponent(game, "monster", 10).hp, hp);
  }
});
test("scaled rewards add modest coins and preserve the original two argument API", () => {
  const game = setup();
  assert.deepEqual(encounterRewards("monster", 2), { coins: 65, xp: 2 });
  game.players[1].level = 5;
  assert.deepEqual(encounterRewards("monster", 2, game), { coins: 77, xp: 2 });
  assert.deepEqual(encounterRewards("monster", 26, game), { coins: 168, xp: 4 });
  assert.deepEqual(encounterRewards("boss", BOSS_TILE_ID, game), { coins: 350, xp: 5 });
});
test("wounded opponents preserve their combat stats and saved rewards after the world grows", () => {
  const game = setup();
  game.wounded[2] = {
    kind: "monster", name: "Saved slime", art: "slime", hp: 17,
    maxHp: 50, attack: 15, defense: 3, reward: { coins: 65, xp: 2 },
  };
  game.players[1].level = 5;
  game.round = 40;
  const restored = JSON.parse(JSON.stringify(game));
  const wounded = pveOpponent(restored, "monster", 2);
  assert.deepEqual([wounded.hp, wounded.maxHp, wounded.attack, wounded.defense, wounded.coins, wounded.xp], [17, 50, 15, 3, 65, 2]);
  assert.deepEqual(encounterRewards("monster", 2, restored), { coins: 65, xp: 2 });
  const reward = encounterRewards("monster", 2, restored);
  reward.coins = 0;
  assert.equal(restored.wounded[2].reward.coins, 65);
  assert.deepEqual(encounterRewards("town", 2, restored), { coins: 80, xp: 2 });
  assert.equal(pveOpponent(restored, "town", 2).name, "ผู้พิทักษ์เมือง");
  delete restored.wounded[2].reward;
  assert.equal(pveOpponent(restored, "monster", 2).hp, 17);
  assert.equal(pveOpponent(restored, "monster", 2).attack, 15);
  assert.equal(pveOpponent(restored, "monster", 2).coins, 77);
});
test("stronger bosses preserve the level three and sigil challenge gate", () => {
  const game = setup();
  const boss = pveOpponent(game, "boss", BOSS_TILE_ID);
  const cityBoss = pveOpponent(game, "cityBoss", 1);
  assert.deepEqual([boss.hp, boss.attack, boss.defense], [400, 40, 16]);
  assert.deepEqual([cityBoss.hp, cityBoss.attack, cityBoss.defense], [150, 27, 9]);
  const player = game.players[0];
  player.sigils = 1;
  player.level = 2;
  assert.equal(canChallengeBoss(player), false);
  player.level = 3;
  player.sigils = 0;
  assert.equal(canChallengeBoss(player), false);
  player.sigils = 1;
  assert.equal(canChallengeBoss(player), true);
});
test("dragon telegraphs burn, midphase cleansing guard, and enraged guard break", () => {
  assert.equal(monsterIntent("dragon", 0), undefined);
  const fire = monsterIntent("dragon", 1)!;
  assert.equal(fire.effect, "burn");
  assert.match(fire.label, /ตั้งรับ/);
  const guard = monsterIntent("dragon", 0, 280, 400)!;
  assert.equal(guard.stance, "guard");
  assert.equal(guard.effect, "cleanse");
  assert.match(guard.label, /ทลายการ์ด/);
  assert.equal(monsterIntent("dragon", 2, 141, 400), undefined);
  const rage = monsterIntent("dragon", 0, 140, 400)!;
  assert.equal(rage.bonus, 20);
  const breakGuard = monsterIntent("dragon", 2, 140, 400)!;
  assert.equal(breakGuard.stance, "break");
  assert.equal(breakGuard.bonus, 20);
  assert.match(breakGuard.label, /โจมตี/);
  assert.equal(monsterIntent("dragon", 1, 140, 400)?.effect, "burn");
  assert.equal(monsterIntent("dragon", 1, 140, 400)?.bonus, 20);
});
test("existing monster guard tells still expose their intended counter", () => {
  assert.equal(monsterIntent("golem", 0)?.stance, "guard");
  assert.equal(monsterIntent("guardian", 1)?.stance, "guard");
  assert.equal(monsterIntent("wolf", 0)?.bonus, 9);
  assert.equal(monsterIntent("slime", 1)?.bonus, 8);
});
test("guarding the announced dragon fire blocks burn while attacking receives lasting burn", () => {
  const guarded = bossFight();
  const attacked = bossFight();
  for (const game of [guarded, attacked]) {
    command(game, { type: "fight", choice: "guard" });
    assert.equal(game.battle!.intent?.effect, "burn");
  }
  command(guarded, { type: "fight", choice: "guard" });
  command(attacked, { type: "fight", choice: "attack" });
  assert.equal(guarded.battle!.jobStates?.a.burn, undefined);
  assert.deepEqual(attacked.battle!.jobStates!.a.burn, { turns: 2, potency: 6 });
  assert.ok(guarded.lastExchange!.attacker.damage < attacked.lastExchange!.attacker.damage);
  command(attacked, { type: "fight", choice: "attack" });
  assert.equal(attacked.pendingBattles![0].battle.jobStates!.a.burn?.turns, 1);
  assert.match(attacked.lastExchange!.result!, /ไฟ\/พิษ/);
});
test("enraged dragon executes its announced guard break and attacking counters it", () => {
  const guarded = bossFight(140);
  const attacked = bossFight(140);
  for (const game of [guarded, attacked]) {
    command(game, { type: "fight", choice: "guard" });
    command(game, { type: "fight", choice: "guard" });
    assert.equal(game.battle!.intent?.stance, "break");
    assert.equal(game.battle!.intent?.bonus, 20);
  }
  command(guarded, { type: "fight", choice: "guard" });
  command(attacked, { type: "fight", choice: "attack" });
  assert.equal(guarded.lastExchange!.defender.choice, "break");
  assert.equal(attacked.lastExchange!.defender.choice, "break");
  assert.ok(guarded.lastExchange!.attacker.damage > attacked.lastExchange!.attacker.damage * 2);
  assert.ok(attacked.lastExchange!.defender.damage > 0);
  assert.match(guarded.lastExchange!.result!, /เจาะการ์ด/);
});
test("midphase cleansing guard clears dragon conditions before their damage resolves", () => {
  const game = bossFight(280);
  game.battle!.enemyJobState = {
    burn: { turns: 2, potency: 100 },
    poison: { turns: 3, potency: 100, stacks: 2 },
    curse: 3, snare: { turns: 1, potency: 100 }, chill: 1,
    echo: { turns: 1, damage: 100 }, hex: { forbidden: "guard", turns: 2, potency: 100 },
  };
  command(game, { type: "fight", choice: "guard" });
  assert.equal(game.lastExchange!.defender.choice, "guard");
  assert.equal(game.lastExchange!.defender.damage, 0);
  assert.equal(game.battle!.hp, 280);
  for (const key of ["burn", "poison", "snare", "chill", "echo", "hex"] as const)
    assert.equal(game.battle!.enemyJobState![key], undefined);
  assert.equal(game.battle!.enemyJobState!.curse, 0);
  assert.doesNotMatch(game.lastExchange!.result ?? "", /รับไฟ\/พิษ|เวทเวลาระเบิด|กับดักทำงาน/);
});
test("dragon damage and reward remain frozen across retreat, JSON restore, and turn resumption", () => {
  const game = bossFight();
  command(game, { type: "fight", choice: "attack" });
  const hp = game.battle!.hp;
  assert.ok(hp < 400);
  command(game, { type: "retreat" });
  assert.deepEqual(game.wounded[BOSS_TILE_ID]!.reward, { coins: 350, xp: 5 });
  const restored: Game = JSON.parse(JSON.stringify(game));
  restored.round = 40;
  restored.players[1].level = 5;
  command(restored, { type: "end" });
  restored.phase = "encounter";
  command(restored, { type: "end" }, "b");
  assert.equal(restored.phase, "combat");
  assert.deepEqual([restored.battle!.hp, restored.battle!.maxHp, restored.battle!.attack, restored.battle!.defense], [hp, 400, 40, 16]);
  assert.deepEqual(restored.battle!.reward, { coins: 350, xp: 5 });
  assert.equal(restored.battle!.exchange, 1);
  assert.equal(restored.battle!.intent?.effect, "burn");
  const player = restored.players[0];
  const coins = player.coins;
  player.weapon = 100;
  command(restored, { type: "fight", choice: "attack" });
  assert.equal(restored.bossWinner, "a");
  assert.equal(player.coins, coins + hp + 350);
  assert.equal(restored.wounded[BOSS_TILE_ID], undefined);
});
test("a fresh challenger receives the injured monster and its original reward after world growth", () => {
  const game = setup();
  game.players[0].pos = 2;
  game.phase = "encounter";
  command(game, { type: "challenge" });
  command(game, { type: "fight", choice: "attack" });
  const hp = game.battle!.hp;
  command(game, { type: "retreat" });
  command(game, { type: "end" });
  const restored: Game = JSON.parse(JSON.stringify(game));
  restored.round = 40;
  const rival = restored.players[1];
  rival.level = 5;
  rival.pos = 2;
  rival.weapon = 100;
  restored.phase = "encounter";
  command(restored, { type: "challenge" }, "b");
  assert.deepEqual([restored.battle!.hp, restored.battle!.maxHp, restored.battle!.attack, restored.battle!.defense], [hp, 50, 15, 3]);
  assert.deepEqual(restored.battle!.reward, { coins: 65, xp: 2 });
  const coins = rival.coins;
  command(restored, { type: "fight", choice: "attack" }, "b");
  assert.equal(rival.coins, coins + 65);
  assert.equal(rival.xp, 2);
  assert.equal(restored.wounded[2], undefined);
  assert.equal(restored.pendingBattles?.length, 0);
});
test('starter woodland remains a recovery farming route when a rival reaches level five', () => {
  const game = setup();
  game.players[1].level = 5;
  game.round = 30;
  assert.equal(pveOpponent(game, 'monster', 2).hp, 90);
  assert.equal(pveOpponent(game, 'monster', 2).attack, 23);
  assert.equal(pveOpponent(game, 'monster', 26).hp, 200);
});
