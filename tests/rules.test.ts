import { test } from "node:test";
import assert from "node:assert/strict";
import { pveOpponent } from "../shared/encounters.ts";
import { MAP, destinations, routeTo } from "../shared/map.ts";
import { skillPoints, SKILL_TREE } from "../shared/skills.ts";
import { validJob } from "../shared/protocol.ts";
import {
  createGame,
  act,
  advanceTimeout,
  rankings,
  autoAction,
} from "../shared/rules.ts";
const seats = (n = 2) =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Hero ${i}`,
    job: "knight" as const,
    bot: false,
  }));
const game = (n = 2) => createGame(seats(n), 1000);
test("each new job can join, train, and use its level-three signature skill", () => {
  const jobs = ["berserker", "paladin", "assassin", "monk", "cleric", "druid", "gunslinger", "warlock"];
  const skills = new Set<string>();
  for (const job of jobs) {
    assert.ok(validJob(job), job);
    const g = createGame([{ ...seats()[0], job }, seats()[1]], 1000);
    const hero = g.players[0];
    assert.ok(hero.hp > 0);
    const signature = SKILL_TREE[job][1];
    skills.add(signature.name);
    hero.level = 4;
    act(g, hero.id, { type: "upgradeSkill", skill: 1 }, 1001, () => 0);
    assert.equal(hero.skillRanks?.[1], 2);
    hero.pos = MAP.find((tile) => tile.kind === "forest")!.id;
    g.phase = "encounter";
    act(g, hero.id, { type: "challenge" }, 1002, () => 0);
    act(g, hero.id, { type: "fight", choice: "skill", skill: 1 }, 1003, () => 0);
    assert.equal(g.lastExchange?.attacker.skillName, signature.name);
    assert.ok(g.lastExchange!.defender.damage > 0);
  }
  assert.equal(skills.size, jobs.length);
  assert.equal(validJob("constructor"), false);
});
test("map routes reach all nodes and never return to start in one move", () => {
  const seen = new Set([0]);
  for (let i = 0; i < 36; i++)
    for (const p of [...seen]) MAP[p].links.forEach((n) => seen.add(n));
  assert.equal(seen.size, 36);
  assert.equal(MAP.filter((n) => n.kind === "town").length, 8);
  assert.deepEqual(
    destinations(0, 1),
    MAP[0].links.slice().sort((a, b) => a - b),
  );
  assert.ok(!destinations(0, 6).includes(0));
});
test("the four districts have room for tile markers and are linked by eight bridges", () => {
  const districts = new Set(MAP.map((tile) => tile.district));
  assert.equal(districts.size, 4);
  for (const district of districts)
    assert.equal(MAP.filter((tile) => tile.district === district).length, 9);
  const bridges = MAP.flatMap((tile) =>
    tile.links.filter((id) => id > tile.id && MAP[id].district !== tile.district),
  );
  assert.equal(bridges.length, 8);
  assert.ok(MAP.every((tile) => MAP.every((other) =>
    tile.id === other.id || Math.hypot(tile.x - other.x, tile.z - other.z) > 1.8,
  )));
});
test("reject out of turn and illegal destinations without modifying state", () => {
  const g = game();
  const before = JSON.stringify(g);
  assert.throws(() => act(g, "p1", { type: "roll" }, 1001, () => 0));
  assert.equal(JSON.stringify(g), before);
  act(g, "p0", { type: "roll" }, 1001, () => 0);
  const rolled = JSON.stringify(g);
  assert.throws(() => act(g, "p0", { type: "move", node: 35 }, 1002, () => 0));
  assert.equal(JSON.stringify(g), rolled);
});
test("hard deadline cancels unfinished fight and produces final ranks", () => {
  const g = game();
  advanceTimeout(g, 1000 + 55 * 60000, () => 0);
  assert.equal(g.phase, "finished");
  assert.equal(rankings(g).length, 2);
  assert.throws(() =>
    act(g, "p0", { type: "roll" }, 1000 + 55 * 60000, () => 0),
  );
});
test("six players keep playing and earning town income past the former round limit", () => {
  const g = game(6);
  let now = 1000;
  for (let i = 0; i < 60 && g.phase !== "finished"; i++) {
    now += 35001;
    advanceTimeout(g, now, () => 0.4);
  }
  assert.equal(g.phase, "roll");
  assert.equal(g.round, 11);
  g.towns = { 1: { owner: "p0", level: 1 } };
  const cash = g.players[0].coins;
  g.turn = 5;
  g.phase = "end";
  act(g, "p5", { type: "end" }, now + 1, () => 0.99);
  assert.equal(g.round, 12);
  assert.equal(g.players[0].coins, cash + 45);
  advanceTimeout(g, g.deadline, () => 0);
  assert.equal(g.phase, "finished");
  assert.equal(rankings(g).length, 6);
});
test("rank ties use competition ranks and include town/equipment wealth", () => {
  const g = game(4);
  g.players[0].coins = 1000;
  g.players[1].coins = 500;
  g.players[2].coins = 500;
  g.players[3].coins = 0;
  assert.deepEqual(
    rankings(g).map((p) => p.rank),
    [1, 2, 2, 4],
  );
  g.towns[1] = { owner: "p3", level: 1 };
  assert.equal(rankings(g).find((p) => p.id === "p3")?.wealth, 300);
});
test("cannot spend unavailable money and can buy then use healing potion", () => {
  const g = game();
  g.players[0].pos = 4;
  g.phase = "shop";
  g.players[0].coins = 0;
  assert.throws(() =>
    act(g, "p0", { type: "buy", item: "potion" }, 1002, () => 0),
  );
  g.players[0].coins = 500;
  act(g, "p0", { type: "buy", item: "potion" }, 1002, () => 0);
  assert.equal(g.players[0].coins, 420);
  g.phase = "roll";
  g.players[0].hp = 1;
  act(g, "p0", { type: "item", item: "potion" }, 1003, () => 0);
  assert.ok(g.players[0].hp > 1);
  assert.equal(g.players[0].items.length, 0);
});
test("automated full games finish and preserve economic and health invariants", () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const g = game(n);
    let now = 1000;
    for (let k = 0; k < 3400 && g.phase !== "finished"; k++) {
      now += 1000;
      autoAction(g, now, () => 0.25);
    }
    assert.equal(g.phase, "finished");
    for (const p of g.players) {
      assert.ok(p.coins >= 0);
      assert.ok(p.recoveryTurns === undefined ? p.hp > 0 : p.hp === 0);
      assert.ok(p.level <= 5);
      assert.ok(p.items.length <= 4);
    }
  }
});
test("a PvP exchange waits for both human choices before applying any damage", () => {
  const g = game();
  g.players[0].pos = 3;
  g.players[1].pos = 3;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge", target: "p1" }, 1001, () => 0);
  autoAction(g, 1002, () => 0, false);
  assert.equal(g.battle?.exchange, 0);
  assert.equal(g.battle?.choices.p1, undefined);
  assert.equal(g.players[1].hp, 100);
  const waitingExchange = g.lastExchange;
  assert.equal(waitingExchange, undefined);
  act(g, "p0", { type: "fight", choice: "skill" }, 1002, () => 0);
  assert.equal(g.battle?.exchange, 0);
  assert.equal(g.players[0].cooldown, 0);
  assert.throws(() => act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0));
  act(g, "p1", { type: "fight", choice: "guard" }, 1003, () => 0);
  assert.equal(g.battle?.exchange, 1);
  assert.deepEqual(g.battle?.choices, {});
  assert.equal(g.lastExchange?.attacker.choice, "skill");
  assert.equal(g.lastExchange?.defender.choice, "guard");
  assert.equal(g.lastExchange?.defender.damage, 100 - g.players[1].hp);
  assert.throws(() => act(g, "p0", { type: "retreat" }, 1004, () => 0));
});
test("a missing PvP choice expires without rolling damage or applying the locked skill", () => {
  const g = game();
  g.players[0].pos = g.players[1].pos = 3;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge", target: "p1" }, 1001, () => 0);
  act(g, "p1", { type: "fight", choice: "skill" }, 1002, () => 0);
  const deadline = g.battle!.deadline;
  assert.throws(() => act(g, "p0", { type: "fight", choice: "attack" }, deadline, () => 0));
  advanceTimeout(g, deadline, () => 0);
  assert.equal(g.phase, "end");
  assert.equal(g.battle, undefined);
  assert.equal(g.lastExchange, undefined);
  assert.ok(g.players.every((p) => p.hp === 100 && p.cooldown === 0 && p.coins === 300));
});
test("the slime warning predicts a stronger counterattack that guard can block", () => {
  const fight = () => {
    const g = game();
    g.phase = "encounter";
    g.players[0].pos = 3;
    act(g, "p0", { type: "challenge" }, 1001, () => 0);
    act(g, "p0", { type: "fight", choice: "guard" }, 1002, () => 0);
    return g;
  };
  const open = fight();
  const guarded = fight();
  assert.equal(open.battle?.intent?.bonus, 8);
  act(open, "p0", { type: "fight", choice: "attack" }, 1003, () => 0);
  act(guarded, "p0", { type: "fight", choice: "guard" }, 1003, () => 0);
  assert.equal(open.lastExchange?.attacker.damage, 16);
  assert.equal(guarded.lastExchange?.attacker.damage, 4);
});
test("a winning town strike reports the reward and no counterattack", () => {
  const g = game();
  g.players[0].pos = 1;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge" }, 1001, () => 0);
  g.battle!.hp = 1;
  act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0);
  assert.equal(g.lastExchange?.node, 1);
  assert.equal(g.lastExchange?.attacker.damage, 0);
  assert.equal(g.lastExchange?.defender.damage, 1);
  assert.equal(g.lastExchange?.defender.choice, undefined);
  assert.match(g.lastExchange?.result ?? "", /ยึดเมืองสำเร็จ.*80 เหรียญ/);
  assert.equal(g.towns[1].owner, "p0");
});
test("shop rejects inherited property names without corrupting money", () => {
  const g = game();
  g.phase = "shop";
  g.players[0].pos = 4;
  assert.throws(() =>
    act(g, "p0", { type: "buy", item: "constructor" } as never, 1002, () => 0),
  );
  assert.equal(g.players[0].coins, 300);
});
test("a skill unlocks at its required level and ranks spend earned points", () => {
  const g = game();
  const upgrade = { type: "upgradeSkill", skill: 0 } as const;
  assert.throws(() => act(g, "p0", upgrade, 1001, () => 0));
  g.players[0].level = 2;
  assert.throws(() => act(g, "p0", { ...upgrade, skill: 1 }, 1001, () => 0));
  act(g, "p0", upgrade, 1001, () => 0);
  assert.equal(g.players[0].skillRanks?.[0], 2);
  assert.throws(() => act(g, "p0", upgrade, 1001, () => 0));
  g.players[0].pos = 1;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge" }, 1002, () => 0);
  assert.throws(() => act(g, "p0", { type: "fight", choice: "skill", skill: 1 }, 1003, () => 0));
  act(g, "p0", { type: "fight", choice: "skill", skill: 0 }, 1003, () => 0);
  assert.equal(g.lastExchange?.defender.damage, 36);
});
test("a random landing event can occur on a shop without replacing the shop", () => {
  const g = game();
  g.phase = "move";
  g.destinations = [4];
  act(g, "p0", { type: "move", node: 4 }, 1001, () => 0);
  assert.equal(g.phase, "shop");
  assert.equal(g.lastLandingEvent?.node, 4);
  assert.equal(g.players[0].coins, 390);
});
test("a treasure tile waits for a click and pays only one server-selected reward", () => {
  const g = game();
  g.phase = "move";
  g.destinations = [16];
  act(g, "p0", { type: "move", node: 16 }, 1001, () => { throw Error("drawn before the click"); });
  assert.equal(g.phase, "treasure");
  assert.equal(g.players[0].coins, 300);
  assert.throws(() => act(g, "p1", { type: "openTreasure" }, 1002, () => 0));
  act(g, "p0", { type: "openTreasure" }, 1002, () => 0);
  assert.equal(g.phase, "treasure");
  assert.equal(g.players[0].coins, 300);
  const unopenedResult = g.treasureResult;
  assert.equal(unopenedResult, undefined);
  const spin = g.treasureSpin!;
  assert.throws(() => act(g, "p0", { type: "openTreasure" }, 1003, () => 0));
  advanceTimeout(g, spin.endsAt - 1, () => 0.9);
  assert.equal(g.players[0].coins, 300);
  advanceTimeout(g, spin.endsAt, () => 0.9);
  assert.equal(g.players[0].coins, 450);
  assert.deepEqual(g.players[0].items, ["dice"]);
  assert.equal(g.treasureResult?.index, 0);
  assert.throws(() => act(g, "p0", { type: "openTreasure" }, spin.endsAt + 1, () => 0));
});
test("the treasure spin pauses the turn and match timers until the reward settles", () => {
  const g = game();
  g.turnEnds = 1102;
  g.deadline = 1202;
  g.phase = "move";
  g.destinations = [16];
  act(g, "p0", { type: "move", node: 16 }, 1001, () => 0);
  act(g, "p0", { type: "openTreasure" }, 1002, () => 0.8);
  const spin = g.treasureSpin!;
  advanceTimeout(g, 1202, () => 0);
  assert.equal(g.phase, "treasure");
  assert.equal(g.players[0].hp, 100);
  assert.throws(() => act(g, "p0", { type: "end" }, 1202, () => 0));
  advanceTimeout(g, spin.endsAt, () => 0);
  assert.equal(g.phase, "end");
  assert.equal(g.turnEnds - spin.endsAt, 100);
  assert.equal(g.deadline - spin.endsAt, 200);
  assert.equal(g.players[0].hp, 75);
  assert.equal(g.treasureSpin, undefined);
});
test("a chest trap cannot knock out the player and a full bag converts loot to coins", () => {
  const g = game();
  g.players[0].hp = 8;
  g.phase = "move";
  g.destinations = [28];
  act(g, "p0", { type: "move", node: 28 }, 1001, () => 0);
  act(g, "p0", { type: "openTreasure" }, 1002, () => 0.85);
  const firstEnd = g.treasureSpin!.endsAt;
  advanceTimeout(g, firstEnd, () => 0);
  assert.equal(g.players[0].hp, 1);
  assert.equal(g.players[0].coins, 300);
  assert.equal(g.treasureResult?.index, 4);
  act(g, "p0", { type: "end" }, firstEnd + 1, () => 0);
  assert.equal(g.treasureResult, undefined);
  g.players[1].items = ["potion", "potion", "potion", "potion"];
  g.phase = "move";
  g.destinations = [33];
  act(g, "p1", { type: "move", node: 33 }, firstEnd + 2, () => 0);
  act(g, "p1", { type: "openTreasure" }, firstEnd + 3, () => 0.2);
  advanceTimeout(g, g.treasureSpin!.endsAt, () => 0);
  assert.equal(g.players[1].coins, 340);
  assert.equal(g.players[1].items.length, 4);
});
test("a human turn timeout leaves the chest unopened", () => {
  const g = game();
  g.phase = "move";
  g.destinations = [16];
  act(g, "p0", { type: "move", node: 16 }, 1001, () => 0);
  advanceTimeout(g, g.turnEnds, () => { throw Error("the player never opened the chest"); });
  assert.equal(g.turn, 1);
  assert.equal(g.players[0].coins, 300);
});
test("fate waits for the active player's choice and pays its reward only once", () => {
  const g = game();
  g.players[0].xp = 1;
  g.phase = "move";
  g.destinations = [31];
  act(g, "p0", { type: "move", node: 31 }, 1001, () => 0.45);
  assert.equal(g.phase, "fate");
  assert.equal(g.players[0].xp, 1);
  assert.throws(() => act(g, "p1", { type: "fate", choice: "safe" }, 1002, () => 0));
  act(g, "p0", { type: "fate", choice: "safe" }, 1002, () => 0);
  assert.throws(() => act(g, "p0", { type: "fate", choice: "safe" }, 1003, () => 0));
  assert.equal(g.phase, "end");
  assert.equal(g.players[0].coins, 350);
  assert.equal(g.players[0].xp, 2);
  assert.match(g.lastLandingEvent?.detail ?? "", /50 เหรียญ/);
});
test("fate's risky HP cost cannot be paid from one HP and timeout chooses the safe option", () => {
  const g = game();
  g.players[0].hp = 1;
  g.phase = "move";
  g.destinations = [31];
  act(g, "p0", { type: "move", node: 31 }, 1001, () => 0.9);
  assert.throws(() => act(g, "p0", { type: "fate", choice: "bold" }, 1002, () => 0));
  advanceTimeout(g, g.turnEnds, () => 0);
  assert.equal(g.players[0].hp, 46);
  assert.equal(g.turn, 1);
});
test("the risky vault resolves after accepting and never kills the player", () => {
  const g = game();
  g.players[0].hp = 16;
  g.phase = "move";
  g.destinations = [31];
  act(g, "p0", { type: "move", node: 31 }, 1001, () => 0);
  assert.equal(g.players[0].hp, 16);
  act(g, "p0", { type: "fate", choice: "bold" }, 1002, () => 0.9);
  assert.equal(g.players[0].hp, 1);
  assert.equal(g.players[0].coins, 300);
});
test("shrine XP can earn a skill point if the player can afford the HP", () => {
  const g = game();
  g.players[0].xp = 1;
  g.phase = "move";
  g.destinations = [31];
  act(g, "p0", { type: "move", node: 31 }, 1001, () => 0.9);
  act(g, "p0", { type: "fate", choice: "bold" }, 1002, () => 0);
  assert.equal(g.players[0].level, 2);
  assert.equal(skillPoints(g.players[0]), 1);
  assert.match(g.lastLandingEvent?.detail ?? "", /ขึ้นเลเวล 2/);
});
test("retreat ends a PvE fight after an exchange without healing the enemy or paying rewards", () => {
  const g = game();
  g.players[0].pos = 1;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge" }, 1001, () => 0);
  assert.throws(() => act(g, "p0", { type: "retreat" }, 1002, () => 0));
  act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0);
  act(g, "p0", { type: "retreat" }, 1003, () => 0);
  assert.equal(g.phase, "end");
  assert.equal(g.wounded[1]?.hp, 34);
  assert.equal(g.players[0].coins, 300);
  assert.equal(g.towns[1], undefined);
});
test("scouted routes match legal destinations and every highlighted step is a board link", () => {
  for (const tile of MAP) {
    for (let steps = 1; steps <= 6; steps++) {
      for (const end of destinations(tile.id, steps)) {
        const path = routeTo(tile.id, end, steps);
        assert.ok(path);
        assert.equal(path.length, steps);
        assert.equal(path.at(-1), end);
        assert.equal(new Set([tile.id, ...path]).size, steps + 1);
        assert.ok(path.every((id, i) => MAP[path[i - 1] ?? tile.id].links.includes(id)));
      }
    }
  }
  assert.equal(routeTo(0, 35, 1), undefined);
});

test("injured monsters and guardians keep their HP for other players and reset when defeated", () => {
  for (const [node, kind] of [[1, "town"], [3, "monster"]] as const) {
    const g = game();
    g.players[0].pos = node;
    g.phase = "encounter";
    act(g, "p0", { type: "challenge" }, 1001, () => 0);
    act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0);
    act(g, "p0", { type: "fight", choice: "guard" }, 1003, () => 0);
    act(g, "p0", { type: "fight", choice: "guard" }, 1004, () => 0);
    assert.equal(pveOpponent(g, kind, node).hp, 34);
    assert.equal(g.players[0].coins, 300);
    act(g, "p0", { type: "end" }, 1005, () => 0);
    g.round = 11;
    g.phase = "move";
    g.destinations = [node];
    act(g, "p1", { type: "move", node }, 1006, () => 0.99);
    act(g, "p1", { type: "challenge" }, 1007, () => 0);
    assert.equal(g.battle?.hp, 34);
    assert.equal(g.battle?.maxHp, 50);
    if (kind === "monster") assert.equal(g.battle?.name, "สไลม์ป่า");
    act(g, "p1", { type: "fight", choice: "skill" }, 1008, () => 0);
    act(g, "p1", { type: "fight", choice: "attack" }, 1009, () => 0);
    assert.equal(g.phase, "end");
    assert.equal(g.wounded[node], undefined);
    assert.equal(g.players[1].coins, kind === "town" ? 380 : 365);
    if (kind === "town") assert.equal(g.towns[node].owner, "p1");
  }
});
test("a monster stays injured when it sends the attacker back to the castle", () => {
  const g = game();
  g.players[0].hp = 1;
  g.players[0].pos = 3;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge" }, 1001, () => 0);
  act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0);
  assert.equal(g.players[0].pos, 0);
  assert.equal(g.wounded[3]?.hp, 34);
});
test("a city invasion can take an owned town before income and clearing it reclaims the town", () => {
  const g = game();
  g.round = 3;
  g.turn = 1;
  g.phase = "end";
  g.towns[1] = { owner: "p0", level: 2 };
  g.wounded[1] = { ...pveOpponent(g, "town", 1), kind: "town", hp: 15 };
  act(g, "p1", { type: "end" }, 1001, () => 0);
  assert.equal(g.cityBoss?.node, 1);
  assert.equal(g.towns[1], undefined);
  assert.equal(g.players[0].coins, 300);
  assert.equal(g.wounded[1], undefined);
  assert.equal(g.lastWorldEvent?.type, "invasion");
  g.phase = "move";
  g.destinations = [1];
  act(g, "p0", { type: "move", node: 1 }, 1002, () => 0.99);
  act(g, "p0", { type: "challenge" }, 1003, () => 0);
  assert.equal(g.battle?.kind, "cityBoss");
  act(g, "p0", { type: "fight", choice: "attack" }, 1004, () => 0);
  const hp = g.battle!.hp;
  act(g, "p0", { type: "retreat" }, 1005, () => 0);
  act(g, "p0", { type: "end" }, 1006, () => 0);
  g.phase = "move";
  g.destinations = [1];
  act(g, "p1", { type: "move", node: 1 }, 1007, () => 0.99);
  act(g, "p1", { type: "challenge" }, 1008, () => 0);
  assert.equal(g.battle?.hp, hp);
  g.battle!.hp = 1;
  act(g, "p1", { type: "fight", choice: "attack" }, 1009, () => 0);
  assert.equal(g.phase, "end");
  assert.deepEqual(g.towns[1], { owner: "p1", level: 2 });
  assert.equal(g.cityBoss, undefined);
  assert.equal(g.bossWinner, undefined);
});
test("round theft can happen with a city boss present and never drains coins below zero", () => {
  const g = game();
  g.round = 4;
  g.turn = 1;
  g.phase = "end";
  g.cityBoss = { node: 1, level: 1 };
  g.players[0].coins = 12;
  act(g, "p1", { type: "end" }, 1001, () => 0.2);
  assert.equal(g.lastWorldEvent?.type, "theft");
  assert.equal(g.players[0].coins, 0);
  assert.equal(g.players[1].coins, 300);
  assert.equal(g.cityBoss.node, 1);
});
test("a knockout rolls a recovery length and skips only that player's future turns", () => {
  const g = game();
  g.players[0].hp = 1;
  g.players[0].pos = 3;
  g.phase = "encounter";
  act(g, "p0", { type: "challenge" }, 1001, () => 0);
  act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0.99);
  assert.equal(g.players[0].recoveryTurns, 3);
  assert.equal(g.players[0].hp, 0);
  assert.equal(g.players[0].coins, 270);
  act(g, "p0", { type: "end" }, 1003, () => 0);
  for (const remaining of [2, 1, 0]) {
    assert.equal(g.turn, 1);
    g.phase = "end";
    act(g, "p1", { type: "end" }, 1004, () => 0);
    assert.equal(g.players[0].recoveryTurns, remaining);
    assert.equal(g.players[0].hp, 0);
  }
  g.phase = "end";
  act(g, "p1", { type: "end" }, 1005, () => 0);
  assert.equal(g.turn, 0);
  assert.equal(g.phase, "roll");
  assert.equal(g.players[0].recoveryTurns, undefined);
  assert.equal(g.players[0].hp, 100);
});
test("simultaneous PvP knockouts skip turns even when nobody is standing", () => {
  const g = game();
  for (const p of g.players) {
    p.hp = 1;
    p.pos = 3;
  }
  g.phase = "encounter";
  act(g, "p0", { type: "challenge", target: "p1" }, 1001, () => 0);
  act(g, "p0", { type: "fight", choice: "attack" }, 1002, () => 0);
  act(g, "p1", { type: "fight", choice: "attack" }, 1003, () => 0);
  assert.deepEqual(g.players.map((p) => p.recoveryTurns), [1, 1]);
  act(g, "p0", { type: "end" }, 1004, () => 0);
  assert.equal(g.turn, 1);
  assert.equal(g.players[0].recoveryTurns, 0);
  assert.equal(g.players[1].recoveryTurns, undefined);
  assert.equal(g.players[1].hp, 100);
});
test("the fixed final boss requires level 3, preserves damage and gives the finisher rank one", () => {
  const g = game(3);
  g.players[0].coins = g.players[2].coins = 10000;
  g.phase = "move";
  g.destinations = [35];
  act(g, "p0", { type: "move", node: 35 }, 1001, () => 0.9);
  assert.throws(() => act(g, "p0", { type: "challenge" }, 1002, () => 0));
  g.players[0].level = 3;
  act(g, "p0", { type: "challenge" }, 1003, () => 0);
  assert.equal(g.battle?.kind, "boss");
  assert.equal(g.battle?.hp, 280);
  act(g, "p0", { type: "fight", choice: "attack" }, 1004, () => 0);
  act(g, "p0", { type: "fight", choice: "guard" }, 1005, () => 0);
  act(g, "p0", { type: "fight", choice: "guard" }, 1006, () => 0);
  assert.equal(g.wounded[35]?.hp, 267);
  act(g, "p0", { type: "end" }, 1007, () => 0);
  g.players[1].level = 5;
  g.players[1].weapon = 3;
  g.wounded[35]!.hp = 12;
  g.phase = "move";
  g.destinations = [35];
  act(g, "p1", { type: "move", node: 35 }, 1008, () => 0.9);
  act(g, "p1", { type: "challenge" }, 1009, () => 0);
  assert.equal(g.battle?.hp, 12);
  act(g, "p1", { type: "fight", choice: "attack" }, 1010, () => 0);
  assert.equal(g.phase, "finished");
  assert.equal(g.endedAt, 1010);
  assert.equal(g.bossWinner, "p1");
  assert.equal(g.wounded[35], undefined);
  assert.deepEqual(rankings(g).map(({ id, rank }) => [id, rank]), [
    ["p1", 1], ["p0", 2], ["p2", 2],
  ]);
});
