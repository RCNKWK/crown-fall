import { BOSS_TILE_ID, MAP, destinations } from "./map.ts";
import { BOSS_MIN_LEVEL, canChallengeBoss, cityEncounter, duelReward, monsterIntent, pveOpponent, pveRewards } from "./encounters.ts";
import { canUpgradeSkill, isSkillSlot, skillRank, skillStats, SKILL_TREE } from "./skills.ts";
import { canChooseFate, FATE, FATE_IDS, FATE_VALUES } from "./fate.ts";
import { FULL_BAG_COINS, TREASURE_SPIN_MS, TREASURE_TABLE } from "./treasure.ts";
import {
  JOBS,
  ITEMS,
  TURN_MS,
  MATCH_MS,
  type Game,
  type Player,
  type Seat,
  type Action,
  type BattleChoice,
  type FightChoice,
  type FateChoice,
  type CombatExchange,
  type SkillSlot,
  type Battle,
} from "./types.ts";
export type Rng = () => number;
const random = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n));
const DUEL_CHOICE_MS = 12000;
const PVE_CHOICE_MS = 8000;
const CITY_NODES = MAP.filter((node) => node.kind === "town");
export const maxHp = (p: Player) => JOBS[p.job].hp + (p.level - 1) * 14;
export const attackPower = (p: Player) =>
  JOBS[p.job].attack + p.weapon * 7 + (p.level - 1) * 4;
export const townValue = (level: number) => 300 * level;
export function wealth(g: Game, p: Player) {
  return (
    p.coins +
    Object.values(g.towns)
      .filter((t) => t.owner === p.id)
      .reduce((a, t) => a + townValue(t.level), 0) +
    (p.weapon * (p.weapon + 1) + p.armor * (p.armor + 1)) * 90 +
    p.crowns * 500
  );
}
export function rankings(g: Game) {
  const entries = g.players.map((p) => ({ id: p.id, name: p.name, wealth: wealth(g, p) }));
  const bossWinner = entries.find((p) => p.id === g.bossWinner);
  const otherPlayers = entries.filter((p) => p !== bossWinner);
  const ranked = otherPlayers.map((p) => ({
    ...p,
    rank: (bossWinner ? 2 : 1) + otherPlayers.filter((q) => q.wealth > p.wealth).length,
  })).sort((a, b) => a.rank - b.rank);
  return bossWinner ? [{ ...bossWinner, rank: 1 }, ...ranked] : ranked;
}
function log(g: Game, text: string) {
  g.lastEvent = text;
  g.log.push(text);
  g.log = g.log.slice(-40);
}
export function createGame(seats: Seat[], now: number): Game {
  if (
    seats.length < 2 ||
    seats.length > 6 ||
    new Set(seats.map((s) => s.id)).size !== seats.length
  )
    throw Error("ต้องมีผู้เล่น 2–6 คน");
  return {
    players: seats.map((s) => ({
      ...s,
      pos: 0,
      hp: JOBS[s.job].hp,
      level: 1,
      xp: 0,
      coins: 300,
      weapon: 0,
      armor: 0,
      items: [],
      crowns: 0,
      slow: 0,
      cooldown: 0,
      skillRanks: [1, 1],
    })),
    turn: 0,
    round: 1,
    phase: "roll",
    startedAt: now,
    deadline: now + MATCH_MS,
    turnEnds: now + TURN_MS,
    dice: 0,
    destinations: [],
    towns: {},
    log: ["การชิงมงกุฎเริ่มขึ้นแล้ว!"],
    usedItem: false,
    wounded: {},
    revision: 0,
    lastEvent: "ยินดีต้อนรับสู่เกาะอรุณ",
  };
}
function finish(g: Game, now: number, message = "หมดเวลาแมตช์ · สรุปอันดับตามทรัพย์สิน") {
  g.endedAt = now;
  g.phase = "finished";
  delete g.battle;
  delete g.pendingFate;
  g.destinations = [];
  log(g, message);
}
function rollWorldEvent(g: Game, rng: Rng) {
  const roll = rng();
  if (g.round >= 4 && !g.cityBoss && roll < 0.15) {
    const { id, name } = CITY_NODES[random(rng, CITY_NODES.length)];
    const town = g.towns[id];
    const priorOwner = town && g.players.find((p) => p.id === town.owner);
    g.cityBoss = { node: id, level: town?.level ?? 1 };
    delete g.towns[id];
    delete g.wounded[id];
    const message = `โกเลมทมิฬบุก${name} #${id + 1}${priorOwner ? ` · ${priorOwner.name} เสียเมือง` : ""} · เมืองไม่มีเจ้าของ`;
    g.lastWorldEvent = { round: g.round, type: "invasion", message };
    log(g, message);
  } else if (roll >= 0.15 && roll < 0.27) {
    const targets = g.players.filter((p) => p.coins > 0 && p.recoveryTurns === undefined);
    if (!targets.length) return;
    const victim = targets[random(rng, targets.length)];
    const loss = Math.min(victim.coins, 55);
    victim.coins -= loss;
    const message = `โจรปล้น ${victim.name} · เสีย ${loss} เหรียญ`;
    g.lastWorldEvent = { round: g.round, type: "theft", message };
    log(g, message);
  }
}
function advanceSeat(g: Game, rng: Rng) {
  if (g.turn === g.players.length - 1) {
    g.round++;
    log(g, `เริ่มรอบที่ ${g.round}`);
    rollWorldEvent(g, rng);
    for (const p of g.players) {
      const income = Object.values(g.towns)
        .filter((t) => t.owner === p.id)
        .reduce((n, t) => n + t.level * 45, 0);
      p.coins += Math.round(income * (p.job === "ranger" ? 1.2 : 1));
      p.cooldown = Math.max(0, p.cooldown - 1);
    }
  }
  g.turn = (g.turn + 1) % g.players.length;
}
function nextTurn(g: Game, now: number, rng: Rng) {
  delete g.battle;
  delete g.pendingFate;
  delete g.treasureResult;
  delete g.lastExchange;
  delete g.lastLandingEvent;
  g.destinations = [];
  g.dice = 0;
  g.usedItem = false;
  for (;;) {
    advanceSeat(g, rng);
    const player = g.players[g.turn];
    if (player.recoveryTurns === undefined) break;
    if (player.recoveryTurns === 0) {
      delete player.recoveryTurns;
      player.hp = maxHp(player);
      log(g, `${player.name} ฟื้นแล้ว · กลับมาเล่นได้`);
      break;
    }
    player.recoveryTurns--;
    log(g, player.recoveryTurns
      ? `ข้ามเทิร์นของ ${player.name} · เหลือพัก ${player.recoveryTurns} เทิร์น`
      : `ข้ามเทิร์นของ ${player.name} · กลับมาเล่นได้ในเทิร์นหน้าของตัวเอง`);
  }
  g.phase = "roll";
  g.turnEnds = now + TURN_MS;
}
function knockOut(g: Game, p: Player, rng: Rng) {
  p.coins -= Math.floor(p.coins * 0.1);
  p.pos = 0;
  p.hp = 0;
  p.recoveryTurns = 1 + random(rng, 3);
  const message = `${p.name} พ่ายแพ้ · พักที่ปราสาท ${p.recoveryTurns} เทิร์น · เสียเงิน 10%`;
  log(g, message);
  return message;
}
function xp(p: Player, n: number) {
  p.xp += n;
  while (p.level < 5 && p.xp >= p.level * 3) {
    p.xp -= p.level * 3;
    p.level++;
    p.hp = Math.min(maxHp(p), p.hp + 24);
  }
}
function beginFight(
  g: Game,
  kind: Battle["kind"],
  now: number,
  target?: string,
) {
  delete g.lastExchange;
  const p = g.players[g.turn];
  const npc = kind === "pvp" ? undefined : pveOpponent(g, kind, p.pos);
  const rival = target ? g.players.find((q) => q.id === target) : undefined;
  const hp = npc?.hp ?? rival!.hp;
  g.battle = {
    kind,
    name: npc?.name ?? rival!.name,
    hp,
    maxHp: npc?.maxHp ?? maxHp(rival!),
    attack: npc?.attack ?? 0,
    defense: npc?.defense ?? 0,
    art: npc?.art,
    intent: monsterIntent(npc?.art, 0),
    exchange: 0,
    choices: {},
    deadline: Math.min(g.turnEnds, now + (kind === "pvp" ? DUEL_CHOICE_MS : PVE_CHOICE_MS)),
    ...(target ? { target } : {}),
  };
  g.phase = "combat";
}
function recordLanding(g: Game, p: Player, name: string, detail: string) {
  g.lastLandingEvent = { node: p.pos, name, detail };
  log(g, `${name} · ${detail}`);
}
function landingEvent(g: Game, p: Player, rng: Rng) {
  const record = (name: string, detail: string) => recordLanding(g, p, name, detail);
  switch (random(rng, 5)) {
    case 0:
      p.coins += 90;
      record("พ่อค้าใจดี", "+90 เหรียญ");
      break;
    case 1: {
      const healed = Math.min(35, maxHp(p) - p.hp);
      p.hp += healed;
      record("น้ำพุศักดิ์สิทธิ์", healed ? `ฟื้น ${healed} HP` : "พลังชีวิตเต็ม");
      break;
    }
    case 2: {
      const level = p.level;
      xp(p, 2);
      record("คัมภีร์โบราณ", p.level > level ? `+2 XP · ขึ้นเลเวล ${p.level}` : "+2 XP");
      break;
    }
    case 3: {
      const lost = Math.min(45, p.coins);
      p.coins -= lost;
      record("พบโจรข้างทาง", `เสีย ${lost} เหรียญ`);
      break;
    }
    case 4:
      p.slow = Math.max(p.slow, 1);
      record("เส้นทางโคลนลื่น", "ลดก้าวในเทิร์นถัดไปอย่างน้อย 1 ช่อง");
      break;
  }
}
function resolveFate(g: Game, p: Player, choice: FateChoice, rng: Rng) {
  const id = g.pendingFate!;
  const { vault, caravan, shrine } = FATE_VALUES;
  const level = p.level;
  let detail: string;
  if (id === "vault") {
    if (choice === "safe") {
      p.coins += vault.salvage;
      detail = `เก็บเสบียงได้ ${vault.salvage} เหรียญ`;
    } else if (rng() < vault.success) {
      p.coins += vault.treasure;
      xp(p, vault.xp);
      detail = `พบหีบจมน้ำ · +${vault.treasure} เหรียญ · +${vault.xp} XP`;
    } else {
      const loss = Math.min(vault.hazard, p.hp - 1);
      p.hp -= loss;
      detail = `กระแสน้ำพัดหีบหาย · เสีย ${loss} HP`;
    }
  } else if (id === "caravan") {
    if (choice === "safe") {
      p.coins += caravan.wages;
      xp(p, caravan.xp);
      detail = `รับค่าจ้าง ${caravan.wages} เหรียญ · +${caravan.xp} XP`;
    } else {
      p.coins -= caravan.potionPrice;
      p.items.push("potion");
      detail = `ซื้อยาฟื้นพลัง ${caravan.potionPrice} เหรียญ`;
    }
  } else if (choice === "safe") {
    const heal = Math.min(shrine.heal, maxHp(p) - p.hp);
    p.hp += heal;
    detail = heal ? `ฟื้น ${heal} HP` : "พลังชีวิตเต็ม";
  } else {
    p.hp -= shrine.offering;
    xp(p, shrine.xp);
    detail = `สละ ${shrine.offering} HP · +${shrine.xp} XP`;
  }
  if (p.level > level) detail += ` · ขึ้นเลเวล ${p.level}`;
  recordLanding(g, p, FATE[id].name, detail);
  delete g.pendingFate;
  g.phase = "end";
}
function land(g: Game, rng: Rng) {
  const p = g.players[g.turn];
  const node = MAP[p.pos];
  const kind = node.kind;
  log(g, `${p.name} ถึง ${node.name}`);
  if (kind === "event") {
    g.pendingFate = FATE_IDS[random(rng, FATE_IDS.length)];
    g.phase = "fate";
    log(g, `${p.name} พบ${FATE[g.pendingFate].name}`);
    return;
  }
  if (kind === "castle" || kind === "heal") {
    p.hp = maxHp(p);
    log(g, "พลังชีวิตฟื้นเต็มแล้ว");
  }
  if (kind === "treasure") {
    g.phase = "treasure";
    return;
  }
  if (rng() < 0.25) landingEvent(g, p, rng);
  g.phase = kind === "shop" ? "shop" :
    kind === "forest" || kind === "town" || kind === "boss" ? "encounter" : "end";
}
function spinTreasure(g: Game, now: number, rng: Rng) {
  const ticket = random(rng, 100);
  let cutoff = 0;
  const index = TREASURE_TABLE.findIndex((entry) => {
    cutoff += entry.chance;
    return ticket < cutoff;
  });
  g.treasureSpin = { index, startedAt: now, endsAt: now + TREASURE_SPIN_MS };
}
function settleTreasure(g: Game, index: number) {
  const p = g.players[g.turn];
  const { name, contents } = TREASURE_TABLE[index];
  const effects: string[] = [];
  if (contents.coins) {
    p.coins += contents.coins;
    effects.push(`+${contents.coins} เหรียญ`);
  }
  if (contents.item) {
    if (p.items.length < 4) {
      p.items.push(contents.item);
      effects.push(ITEMS[contents.item].name);
    } else {
      p.coins += FULL_BAG_COINS;
      effects.push(`กระเป๋าเต็ม · รับ ${FULL_BAG_COINS} เหรียญแทนไอเทม`);
    }
  }
  if (contents.damage) {
    const loss = Math.min(contents.damage, p.hp - 1);
    p.hp -= loss;
    effects.push(`เสีย ${loss} HP`);
  }
  if (contents.slow) {
    p.slow = Math.max(p.slow, contents.slow);
    effects.push(`เทิร์นถัดไปลดก้าว ${p.slow}`);
  }
  const detail = effects.join(" · ");
  g.treasureResult = { index, detail };
  log(g, `${p.name} เปิดหีบ · ${name} · ${detail}`);
  g.phase = "end";
}
function requireOk(ok: unknown, message = "ทำรายการนี้ไม่ได้ในตอนนี้"): asserts ok {
  if (!ok) throw Error(message);
}
function settleBattle(g: Game, now: number, rng: Rng) {
  const b = g.battle!;
  const p = g.players[g.turn];
  const foe = b.target ? g.players.find((q) => q.id === b.target) : undefined;
  const left = b.choices[p.id];
  const right: BattleChoice = foe ? b.choices[foe.id] : { type: "attack" };
  const a = left.type;
  const d = right.type;
  const leftSkill = left.skill === undefined ? undefined : skillStats(p, left.skill);
  const rightSkill = foe && right.skill !== undefined ? skillStats(foe, right.skill) : undefined;
  const attackerHp = p.hp;
  const defenderHp = foe?.hp ?? b.hp;
  const damage = (
    who: Player,
    choice: FightChoice,
    defense: number,
    skill: typeof leftSkill,
    reduction: number,
  ) => {
    if (choice === "guard") return 0;
    if (skill) {
      who.cooldown = 2;
      who.hp = Math.min(maxHp(who), who.hp + (skill.heal ?? 0));
    }
    return Math.max(
      1,
      Math.round(
        (attackPower(who) * (skill?.power ?? 1) + random(rng, 7) -
          Math.max(0, defense - (skill?.pierce ?? 0))) * reduction,
      ),
    );
  };
  const hit = damage(
    p,
    a,
    foe ? JOBS[foe.job].defense + foe.armor * 4 : b.defense,
    leftSkill,
    d === "guard" ? 0.35 + (leftSkill?.guardBreak ?? 0) : 1 - (rightSkill?.ward ?? 0),
  );
  const counter = foe
    ? damage(foe, d, JOBS[p.job].defense + p.armor * 4, rightSkill,
      a === "guard" ? 0.35 + (rightSkill?.guardBreak ?? 0) : 1 - (leftSkill?.ward ?? 0))
    : Math.max(
        1,
        Math.round(
          (b.attack + (b.intent?.bonus ?? 0) + random(rng, 6) - JOBS[p.job].defense - p.armor * 4) *
            (a === "guard" ? 0.25 : 1 - (leftSkill?.ward ?? 0)),
        ),
      );
  const countered = !!foe || b.hp > hit;
  const exchange: CombatExchange = {
    revision: g.revision + 1,
    node: p.pos,
    kind: b.kind,
    art: b.art,
    attacker: {
      id: p.id,
      name: p.name,
      job: p.job,
      choice: a,
      skillName: left.skill === undefined ? undefined : SKILL_TREE[p.job][left.skill].name,
      hpBefore: attackerHp,
      hpAfter: Math.max(0, p.hp - (countered ? counter : 0)),
      maxHp: maxHp(p),
      damage: countered ? Math.min(p.hp, counter) : 0,
    },
    defender: {
      id: foe?.id,
      name: foe?.name ?? b.name,
      job: foe?.job,
      choice: countered ? d : undefined,
      skillName: foe && right.skill !== undefined ? SKILL_TREE[foe.job][right.skill].name : undefined,
      hpBefore: defenderHp,
      hpAfter: Math.max(0, (foe?.hp ?? b.hp) - hit),
      maxHp: foe ? maxHp(foe) : b.maxHp,
      damage: Math.min(foe?.hp ?? b.hp, hit),
    },
  };
  g.lastExchange = exchange;
  if (foe) {
    foe.hp -= hit;
    p.hp -= counter;
  } else {
    b.hp -= hit;
    if (countered) p.hp -= counter;
    if (b.kind !== "pvp") {
      if (b.hp <= 0) delete g.wounded[p.pos];
      else if (hit > 0) g.wounded[p.pos] = {
        kind: b.kind, name: b.name, art: b.art,
        hp: b.hp, maxHp: b.maxHp, attack: b.attack, defense: b.defense,
      };
    }
  }
  b.exchange++;
  log(g, `${p.name} ทำ ${exchange.defender.damage} ดาเมจ · รับ ${exchange.attacker.damage} · ยก ${b.exchange}/3`);
  if (foe) {
    if (p.hp <= 0 || foe.hp <= 0) {
      if (p.hp > 0 && foe.hp <= 0) {
        const gold = duelReward(foe);
        foe.coins -= gold;
        p.coins += gold;
        exchange.result = `${p.name} ชนะดวล +${gold} เหรียญ`;
      } else if (foe.hp > 0 && p.hp <= 0) {
        const gold = duelReward(p);
        p.coins -= gold;
        foe.coins += gold;
        exchange.result = `${foe.name} ชนะดวล +${gold} เหรียญ`;
      } else exchange.result = "ดวลเสมอ";
      log(g, exchange.result);
      if (p.hp <= 0) exchange.result += ` · ${knockOut(g, p, rng)}`;
      if (foe.hp <= 0) exchange.result += ` · ${knockOut(g, foe, rng)}`;
      delete g.battle;
      g.phase = "end";
      return;
    }
  } else if (b.kind !== "pvp" && b.hp <= 0) {
    const { coins: reward, xp: earnedXp } = pveRewards[b.kind];
    p.coins += reward;
    xp(p, earnedXp);
    if (b.kind === "cityBoss") {
      g.towns[p.pos] = { owner: p.id, level: g.cityBoss!.level };
      delete g.cityBoss;
      exchange.result = `ปราบโกเลมทมิฬและยึด${MAP[p.pos].name} · +${reward} เหรียญ · +${earnedXp} XP`;
    } else if (b.kind === "town") {
      g.towns[p.pos] = { owner: p.id, level: g.towns[p.pos]?.level ?? 1 };
      exchange.result = `ยึดเมืองสำเร็จ · ${MAP[p.pos].name} · +${reward} เหรียญ`;
    } else if (b.kind === "boss") {
      g.bossWinner = p.id;
      p.crowns++;
      exchange.result = `${p.name} พิชิตราชามังกรและชนะเกม!`;
      finish(g, now, exchange.result);
      return;
    } else exchange.result = `ชนะการต่อสู้ · +${reward} เหรียญ · +2 XP`;
    log(g, exchange.result);
    delete g.battle;
    g.phase = "end";
    return;
  } else if (p.hp <= 0) {
    exchange.result = knockOut(g, p, rng);
    delete g.battle;
    g.phase = "end";
    return;
  }
  if (b.exchange >= 3) {
    exchange.result = b.kind === "pvp" ? "ครบ 3 ยก · ถอนตัว" :
      `ครบ 3 ยก · ${b.name} เหลือ ${b.hp}/${b.maxHp} HP`;
    log(g, exchange.result);
    delete g.battle;
    g.phase = "end";
    return;
  }
  b.choices = {};
  b.intent = monsterIntent(b.art, b.exchange);
  b.deadline = Math.min(g.turnEnds, now + (b.kind === "pvp" ? DUEL_CHOICE_MS : PVE_CHOICE_MS));
}
export function act(
  g: Game,
  userId: string,
  a: Action,
  now: number,
  rng: Rng,
): void {
  requireOk((g.phase as string) !== "finished", "เกมจบแล้ว");
  requireOk(!g.treasureSpin, "กำลังหมุนวงล้อสมบัติ");
  requireOk(now < g.deadline, "หมดเวลาแมตช์");
  requireOk(now <= g.turnEnds, "หมดเวลาเทิร์น");
  const p = g.players[g.turn];
  const defender = g.phase === "combat" && g.battle?.target === userId;
  requireOk(p.id === userId || defender, "ยังไม่ใช่ตาของคุณ");
  requireOk(!defender || a.type === "fight", "เลือกการต่อสู้เท่านั้น");
  switch (a.type) {
    case "roll":
      requireOk(g.phase === "roll");
      g.dice = Math.max(1, 1 + random(rng, 6) - p.slow);
      p.slow = 0;
      g.destinations = destinations(p.pos, g.dice);
      g.phase = g.destinations.length ? "move" : "end";
      log(g, `${p.name} ทอยได้ ${g.dice}`);
      break;
    case "move":
      requireOk(
        g.phase === "move" && g.destinations.includes(a.node),
        "เลือกช่องที่ไฮไลต์เท่านั้น",
      );
      p.pos = a.node;
      g.destinations = [];
      land(g, rng);
      break;
    case "challenge": {
      requireOk(g.phase === "encounter");
      const kind = MAP[p.pos].kind;
      if (a.target) {
        const q = g.players.find((q) => q.id === a.target);
        requireOk(
          q &&
            q.id !== p.id &&
            q.recoveryTurns === undefined &&
            q.pos === p.pos &&
            (kind === "forest" || kind === "town"),
        );
        beginFight(g, "pvp", now, q.id);
      } else if (kind === "town") {
        requireOk(g.towns[p.pos]?.owner !== p.id);
        beginFight(g, cityEncounter(g, p.pos), now);
      } else if (kind === "boss") {
        requireOk(canChallengeBoss(p), `ต้องเลเวล ${BOSS_MIN_LEVEL} ขึ้นไปจึงท้าราชามังกรได้`);
        beginFight(g, "boss", now);
      } else {
        requireOk(kind === "forest");
        beginFight(g, "monster", now);
      }
      break;
    }
    case "fate":
      requireOk(g.phase === "fate" && g.pendingFate && canChooseFate(g.pendingFate, a.choice, p), "เลือกทางนี้ไม่ได้");
      resolveFate(g, p, a.choice, rng);
      break;
    case "openTreasure":
      requireOk(g.phase === "treasure" && now < g.turnEnds, "ตอนนี้ไม่มีหีบให้เปิด");
      spinTreasure(g, now, rng);
      break;
    case "retreat": {
      const battle = g.battle;
      requireOk(g.phase === "combat" && battle && battle.kind !== "pvp" && battle.exchange > 0,
        "ถอนตัวได้หลังปะทะอย่างน้อยหนึ่งยกในการสู้มอนสเตอร์");
      const result = `ถอนตัว · ${battle.name} เหลือ ${battle.hp}/${battle.maxHp} HP`;
      if (g.lastExchange) g.lastExchange.result = result;
      delete g.battle;
      g.phase = "end";
      log(g, result);
      break;
    }
    case "pay": {
      requireOk(g.phase === "encounter" && MAP[p.pos].kind === "town");
      const town = g.towns[p.pos];
      requireOk(town && town.owner !== p.id);
      const owner = g.players.find((q) => q.id === town.owner)!;
      const fee = Math.min(p.coins, town.level * 45);
      p.coins -= fee;
      owner.coins += fee;
      log(g, `จ่ายค่าผ่านทาง ${fee} เหรียญ`);
      g.phase = "end";
      break;
    }
    case "fight": {
      requireOk(g.phase === "combat" && g.battle);
      requireOk(a.exchange === undefined || a.exchange === g.battle.exchange, "ยกนี้จบแล้ว กรุณาเลือกใหม่");
      requireOk(g.battle.kind !== "pvp" || now < g.battle.deadline, "หมดเวลาเลือกของยกนี้");
      requireOk(["attack", "guard", "skill"].includes(a.choice));
      const who = g.players.find((q) => q.id === userId)!;
      requireOk(!g.battle.choices[userId], "เลือกแล้ว รอคู่ต่อสู้");
      const selected: BattleChoice = { type: a.choice };
      if (a.choice === "skill") {
        const slot = a.skill === undefined ? 0 : a.skill;
        requireOk(isSkillSlot(slot) && who.level >= SKILL_TREE[who.job][slot].unlock, "สกิลนี้ยังไม่ปลดล็อก");
        requireOk(who.cooldown === 0, "สกิลยังพักอยู่");
        selected.skill = slot;
      }
      g.battle.choices[userId] = selected;
      if (
        !g.battle.target ||
        (g.battle.choices[p.id] && g.battle.choices[g.battle.target])
      )
        settleBattle(g, now, rng);
      break;
    }
    case "upgradeSkill": {
      requireOk(g.phase === "roll" && isSkillSlot(a.skill) && canUpgradeSkill(p, a.skill), "ยังอัปสกิลนี้ไม่ได้");
      p.skillRanks ??= [1, 1];
      p.skillRanks[a.skill]++;
      log(g, `${p.name} อัป ${SKILL_TREE[p.job][a.skill].name} เป็นแรงก์ ${p.skillRanks[a.skill]}`);
      break;
    }
    case "buy": {
      requireOk(g.phase === "shop");
      if (a.item === "weapon" || a.item === "armor") {
        requireOk(p[a.item] < 3, "อุปกรณ์เต็มระดับแล้ว");
        const cost = (p[a.item] + 1) * 180;
        requireOk(p.coins >= cost, "เหรียญไม่พอ");
        p.coins -= cost;
        p[a.item]++;
      } else {
        requireOk(a.item in ITEMS);
        requireOk(p.items.length < 4, "กระเป๋าเต็ม");
        requireOk(p.coins >= ITEMS[a.item].price, "เหรียญไม่พอ");
        p.coins -= ITEMS[a.item].price;
        p.items.push(a.item);
      }
      log(g, `${p.name} ซื้ออุปกรณ์แล้ว`);
      break;
    }
    case "upgrade": {
      requireOk(g.phase === "encounter" || g.phase === "town");
      const town = g.towns[p.pos];
      requireOk(town?.owner === p.id && town.level < 3);
      const cost = town.level * 180;
      requireOk(p.coins >= cost, "เหรียญไม่พอ");
      p.coins -= cost;
      town.level++;
      log(g, `อัปเกรดเมืองเป็นระดับ ${town.level}`);
      g.phase = "end";
      break;
    }
    case "item": {
      requireOk(g.phase === "roll" && !g.usedItem && p.items.includes(a.item));
      if (a.item === "dice")
        requireOk(Number.isInteger(a.value) && a.value! >= 1 && a.value! <= 6);
      if (a.item === "curse")
        requireOk(g.players.some((q) => q.id === a.target && q.id !== p.id));
      p.items.splice(p.items.indexOf(a.item), 1);
      g.usedItem = true;
      if (a.item === "potion") p.hp = Math.min(maxHp(p), p.hp + 50);
      else if (a.item === "curse")
        g.players.find((q) => q.id === a.target)!.slow = 2;
      else {
        g.dice = Math.max(1, a.value! - p.slow);
        p.slow = 0;
        g.destinations = destinations(p.pos, g.dice);
        g.phase = g.destinations.length ? "move" : "end";
      }
      log(g, `${p.name} ใช้ ${ITEMS[a.item].name}`);
      break;
    }
    case "end":
      requireOk(["end", "shop", "encounter", "town", "treasure"].includes(g.phase));
      if (
        g.phase === "encounter" &&
        MAP[p.pos].kind === "town" &&
        g.towns[p.pos] &&
        g.towns[p.pos].owner !== p.id
      ) {
        const t = g.towns[p.pos];
        const cost = Math.min(p.coins, t.level * 45);
        p.coins -= cost;
        g.players.find((q) => q.id === t.owner)!.coins += cost;
      }
      nextTurn(g, now, rng);
      break;
    default:
      throw Error("ไม่รู้จักคำสั่ง");
  }
  g.revision++;
}
export function autoAction(g: Game, now: number, rng: Rng, resolveBoth = true) {
  if (g.phase === "finished") return;
  if (g.treasureSpin) {
    advanceTimeout(g, now, rng);
    return;
  }
  if (now >= g.deadline) {
    finish(g, now);
    g.revision++;
    return;
  }
  const p = g.players[g.turn];
  const bossReady = canChallengeBoss(p) && p.hp >= maxHp(p) * 0.68 &&
    (p.weapon >= 1 || (g.wounded[BOSS_TILE_ID]?.hp ?? Infinity) <= 70);
  const cityBoss = g.cityBoss;
  const cityBossReady = !!cityBoss && p.hp >= maxHp(p) * 0.7 &&
    (p.weapon >= 1 || (g.wounded[cityBoss.node]?.hp ?? Infinity) <= attackPower(p));
  let a: Action;
  if (g.phase === "roll") {
    const upgrade = ([0, 1] as const).find((slot) => canUpgradeSkill(p, slot));
    a = upgrade !== undefined ? { type: "upgradeSkill", skill: upgrade } :
      p.hp < maxHp(p) * 0.55 && p.items.includes("potion") && !g.usedItem
        ? { type: "item", item: "potion" }
        : { type: "roll" };
  } else if (g.phase === "move") {
    const priority = (node: number) => {
      if (node === BOSS_TILE_ID) return bossReady ? 6 : -1;
      if (node === cityBoss?.node) return cityBossReady ? 5 : -1;
      if (MAP[node].kind === "heal" && p.hp < 50) return 4;
      return MAP[node].kind === "town" && !g.towns[node] ? 3 : 0;
    };
    const preferred = g.destinations.slice().sort((a, b) => priority(b) - priority(a));
    a = { type: "move", node: preferred[0] };
  } else if (g.phase === "fate") {
    a = { type: "fate", choice: "safe" };
  } else if (g.phase === "treasure") {
    a = { type: p.bot && now < g.turnEnds ? "openTreasure" : "end" };
  } else if (g.phase === "encounter") {
    const t = g.towns[p.pos];
    a =
      p.pos === BOSS_TILE_ID ? (bossReady ? { type: "challenge" } : { type: "end" }) :
      p.pos === cityBoss?.node ? (cityBossReady ? { type: "challenge" } : { type: "end" }) :
      t?.owner === p.id
        ? t.level < 3 && p.coins >= t.level * 180
          ? { type: "upgrade" }
          : { type: "end" }
        : p.hp > 30
          ? { type: "challenge" }
          : t
            ? { type: "pay" }
            : { type: "end" };
  } else if (g.phase === "combat") {
    const b = g.battle!;
    const exchange = b.exchange;
    if (b.kind === "pvp" && now >= b.deadline) return;
    if (!b.choices[p.id] && (b.kind !== "pvp" || p.bot))
      act(
        g,
        p.id,
        autoFight(p),
        Math.min(now, g.turnEnds),
        rng,
      );
    if (
      resolveBoth &&
      g.battle === b &&
      b.exchange === exchange &&
      g.battle.target
    ) {
      const q = g.players.find((q) => q.id === g.battle!.target)!;
      if (q.bot && !g.battle.choices[q.id])
        act(
          g,
          q.id,
          autoFight(q),
          Math.min(now, g.turnEnds),
          rng,
        );
    }
    return;
  } else if (g.phase === "shop")
    a =
      p.level >= BOSS_MIN_LEVEL && p.weapon >= 1 && p.armor < 2 && p.coins >= (p.armor + 1) * 180
        ? { type: "buy", item: "armor" }
        : p.weapon < 3 && p.coins >= (p.weapon + 1) * 180
        ? { type: "buy", item: "weapon" }
        : p.items.length < 2 && p.coins >= 160
          ? { type: "buy", item: "potion" }
          : { type: "end" };
  else a = { type: "end" };
  act(g, p.id, a, Math.min(now, g.turnEnds), rng);
}
export function autoFight(p: Player): Extract<Action, { type: "fight" }> {
  if (p.cooldown > 0) return { type: "fight", choice: "attack" };
  const skill: SkillSlot =
    p.level >= SKILL_TREE[p.job][1].unlock && skillRank(p, 1) >= skillRank(p, 0) ? 1 : 0;
  return { type: "fight", choice: "skill", skill };
}
export function advanceTimeout(g: Game, now: number, rng: Rng) {
  if (g.phase === "finished") return;
  const spin = g.treasureSpin;
  if (spin) {
    if (now < spin.endsAt) return;
    const paused = spin.endsAt - spin.startedAt;
    g.turnEnds += paused;
    g.deadline += paused;
    delete g.treasureSpin;
    settleTreasure(g, spin.index);
    g.revision++;
  }
  if (now >= g.deadline) {
    finish(g, now);
    g.revision++;
    return;
  }
  if (g.battle?.kind === "pvp" && now >= g.battle.deadline) {
    delete g.battle;
    g.phase = "end";
    log(g, "ยุติการดวล · เลือกคำสั่งไม่ครบทั้งสองฝ่าย");
    g.revision++;
  }
  if (now >= g.turnEnds) {
    const turn = g.turn,
      round = g.round;
    for (
      let i = 0;
      i < 24 &&
      (g.phase as string) !== "finished" &&
      g.turn === turn &&
      g.round === round;
      i++
    )
      autoAction(g, now, rng);
    if (
      (g.phase as string) !== "finished" &&
      g.turn === turn &&
      g.round === round
    )
      nextTurn(g, now, rng);
    if ((g.phase as string) !== "finished") g.turnEnds = now + TURN_MS;
  } else if (g.battle && now >= g.battle.deadline) autoAction(g, now, rng);
}
