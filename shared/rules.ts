import { BOSS_TILE_ID, MAP, destinations, routeTo,routeOptions } from "./map.ts";
import { BOSS_MIN_LEVEL, pendingBattleFor, canChallengeBoss, cityEncounter, duelReward, monsterIntent, pveOpponent, encounterRewards } from "./encounters.ts";
import { canUpgradeSkill, isSkillSlot, skillRank, skillStats, SKILL_TREE } from "./skills.ts";
import { canRollFateRisk, FATE_NAMES, FATE_IDS, FATE_VALUES } from "./fate.ts";
import { FULL_BAG_COINS, TREASURE_SPIN_MS, treasureTable } from "./treasure.ts";
import {woodlandReward,routeAmbush,INNER_ROAD_DAMAGE} from "./regions.ts";
import {planWorldEvent,resolveWorldEvent} from "./world-events.ts";
import {
  JOBS,
  ITEMS,
  TURN_MS,
  MATCH_MS,
  MAX_PLAYER_LEVEL,
  type Game,
  type Player,
  type Seat,
  type Action,
  type BattleChoice,
  type FightChoice,
  type CombatExchange,
  type SkillSlot,
  type Battle,
} from "./types.ts";
import { maxHp } from "./player-stats.ts";
import {wealth} from "./economy.ts";
export {wealth,townValue} from "./economy.ts";
import {log} from "./events.ts";
import {expireSabotage, prankTargets, usePrankItem, triggerRouteTraps, visitSealedShop, divertTownIncome} from "./sabotage.ts";
import { createSecretQuest, progressSecretQuest, comebackOffer, progressComeback } from "./quests.ts";
import { RELICS, RELIC_PRICE, validRelic, townToll, equipmentWard, leechHealing, thornsDamage, WEAPON_EFFECTS, ARMOR_EFFECTS, ENCHANTMENT_PRICE } from "./gear.ts";
import { JOB_TRAITS, playerJobPath } from "./job-traits.ts";
import { beginJobPlan, jobState, planJobAction, finishJobStates, jobSkillUnavailable } from "./job-combat.ts";
import { combatMaxHp, pathOptions, pathSkillInfo } from "./path-combat.ts";
import { executePathAction, expirePathSites, dropCargo, pathActionOptions } from "./path-world.ts";
import { townServiceOptions } from "./town-services.ts";
export { maxHp } from "./player-stats.ts";
export type Rng = () => number;
const random = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n));
const PVE_CHOICE_MS = 8000;
export const xpToNextLevel = (level: number) =>
  level < MAX_PLAYER_LEVEL ? level * 3 : undefined;
export const attackPower = (p: Player) =>
  JOBS[p.job].attack + p.weapon * 7 + (p.level - 1) * 4;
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
export function createGame(seats: Seat[], now: number, rng?: Rng): Game {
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
      sigils: 0,
      monsterWins: 0,
      ...(rng ? { secretQuest: createSecretQuest(rng) } : {}),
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
    bossDamage: {},
    revision: 0,
    lastEvent: "ยินดีต้อนรับสู่เกาะอรุณ",
  };
}
function finish(g: Game, now: number, message = "หมดเวลาแมตช์ · สรุปอันดับตามทรัพย์สิน") {
  g.endedAt = now;
  g.phase = "finished";
  releaseDuelClock(g, now);
  delete g.battle;
  delete g.pendingBattles;
  g.destinations = [];
  log(g, message);
}
function advanceSeat(g: Game, rng: Rng) {
  if (g.turn === g.players.length - 1) {
    g.round++;
    expireSabotage(g);
    expirePathSites(g);
    log(g, `เริ่มรอบที่ ${g.round}`);
    resolveWorldEvent(g, rng);
    for (const p of g.players) {
      const income = Object.values(g.towns)
        .filter((t) => t.owner === p.id)
        .reduce((n, t) => n + t.level * 45, 0);
      const earned = Math.round(income * (1 + (p.job === "ranger" ? 0.2 : 0) + (playerJobPath(p)?.income ?? 0)));
      p.coins += divertTownIncome(g,p,earned);
      p.cooldown = Math.max(0, p.cooldown - 1);
    }
  }
  g.turn = (g.turn + 1) % g.players.length;
}
function nextTurn(g: Game, now: number, rng: Rng) {
  delete g.battle;
  delete g.treasureResult;
  delete g.lastExchange;
  delete g.lastLandingEvent;
  g.destinations = [];
  g.dice = 0;
  g.usedItem = false;
  g.usedPathAction = false;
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
  resumeBattle(g, now);
}
function knockOut(g: Game, p: Player, rng: Rng) {
  dropCargo(g,p);
  g.pendingBattles = g.pendingBattles?.filter(pending => pending.player !== p.id && pending.battle.target !== p.id);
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
  for (let cost = xpToNextLevel(p.level); cost !== undefined && p.xp >= cost; cost = xpToNextLevel(p.level)) {
    p.xp -= cost;
    p.level++;
    p.hp = Math.min(maxHp(p), p.hp + 24);
  }
}
function isUntimedDuel(g: Game) {
  return g.phase === "combat" && g.battle?.kind === "pvp";
}
function releaseDuelClock(g: Game, now: number) {
  const battle = g.battle;
  if (battle?.kind !== "pvp" || battle.pauseStartedAt === undefined) return;
  const elapsed = Math.max(0, now - battle.pauseStartedAt);
  g.turnEnds += elapsed;
  g.deadline += elapsed;
  delete battle.pauseStartedAt;
}
function pauseBattle(g: Game, now: number) {
  const battle = g.battle!;
  const player = g.players[g.turn];
  releaseDuelClock(g, now);
  battle.choices = {};
  if (battle.kind !== "pvp") g.wounded[player.pos] = {
    kind: battle.kind, name: battle.name, art: battle.art,
    hp: battle.hp, maxHp: battle.maxHp, attack: battle.attack, defense: battle.defense, reward:battle.reward,
  };
  (g.pendingBattles ??= []).push({
    player: player.id,
    node: player.pos,
    battle,
    townOwner: g.towns[player.pos]?.owner,
    wounded: !!g.wounded[player.pos],
  });
  delete g.battle;
  g.phase = "end";
}
function resumeBattle(g: Game, now: number) {
  const player = g.players[g.turn];
  const pending = pendingBattleFor(g,player.id);
  if (!pending) return;
  g.pendingBattles = g.pendingBattles!.filter(saved => saved !== pending);
  const battle = pending.battle;
  const rivalId = pending.player === player.id ? battle.target : pending.player;
  const rival = g.players.find(candidate => candidate.id === rivalId);
  const invalidPlayer = player.pos !== pending.node || player.recoveryTurns !== undefined;
  const invalidDuel = battle.kind === "pvp" && (!rival || rival.pos !== pending.node || rival.recoveryTurns !== undefined);
  const invalidEnemy = battle.kind !== "pvp" && (
    (pending.wounded && g.wounded[pending.node]?.kind !== battle.kind) ||
    (MAP[pending.node].kind === "town" && (cityEncounter(g,pending.node) !== battle.kind || g.towns[pending.node]?.owner !== pending.townOwner))
  );
  if (invalidPlayer || invalidDuel || invalidEnemy) {
    log(g, `${player.name} · คู่ต่อสู้เดิมสิ้นสุดการต่อสู้แล้ว`);
    return;
  }
  if (battle.kind === "pvp") {
    battle.target = rival!.id;
    battle.name = rival!.name;
    battle.hp = rival!.hp;
    battle.maxHp = maxHp(rival!);
    battle.pauseStartedAt = now;
    battle.deadline = 0;
  } else {
    const opponent = pveOpponent(g,battle.kind,pending.node);
    battle.hp = opponent.hp;
    battle.maxHp = opponent.maxHp;
    battle.attack = opponent.attack;
    battle.defense = opponent.defense;
    battle.deadline = Math.min(g.turnEnds, now + PVE_CHOICE_MS);
  }
  battle.segmentExchanges = 0;
  battle.choices = {};
  battle.intent = monsterIntent(battle.art,battle.exchange % 3,battle.hp,battle.maxHp);
  g.battle = battle;
  g.phase = "combat";
  log(g, `${player.name} กลับเข้าสู้กับ ${battle.name} · สู้ต่อจากเทิร์นก่อน`);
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
    reward:npc ? {coins:npc.coins,xp:npc.xp} : undefined,
    maxHp: npc?.maxHp ?? maxHp(rival!),
    attack: npc?.attack ?? 0,
    defense: npc?.defense ?? 0,
    art: npc?.art,
    intent: monsterIntent(npc?.art, 0, npc?.hp, npc?.maxHp),
    exchange: 0,
    choices: {},
    deadline: kind === "pvp" ? 0 : Math.min(g.turnEnds, now + PVE_CHOICE_MS),
    ...(kind === "pvp" ? { pauseStartedAt: now } : {}),
    ...(target ? { target } : {}),
  };
  for (const entrant of rival ? [p,rival] : [p]) {
    const energy=entrant.pathEnergy??0;
    if(energy && ((entrant.job==='cleric'&&entrant.jobPath===0)||(entrant.job==='druid'&&entrant.jobPath===1))) {
      const state=entrant.job==='cleric'?{faith:energy}:{growth:energy};
      g.battle.jobStates ??= {};
      Object.defineProperty(g.battle.jobStates,entrant.id,{value:state,writable:true,enumerable:true,configurable:true});
      entrant.pathEnergy=0;
    }
  }
  if (kind !== "pvp" && p.townWard) {
    g.battle.townWard = true;
    delete p.townWard;
  }
  g.phase = "combat";
}
function recordLanding(g: Game, p: Player, name: string, detail: string, kind?: "fate") {
  g.lastLandingEvent = { node: p.pos, name, detail, kind };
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
function resolveFate(g: Game, p: Player, rng: Rng) {
  const id = FATE_IDS[random(rng, FATE_IDS.length)];
  const risky = canRollFateRisk(id, p) && rng() < 0.5;
  const { vault, caravan, shrine } = FATE_VALUES;
  const level = p.level;
  let detail: string;
  if (id === "vault") {
    if (!risky) {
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
    if (!risky) {
      p.coins += caravan.wages;
      xp(p, caravan.xp);
      detail = `รับค่าจ้าง ${caravan.wages} เหรียญ · +${caravan.xp} XP`;
    } else {
      p.coins -= caravan.potionPrice;
      p.items.push("potion");
      detail = `ซื้อยาฟื้นพลัง ${caravan.potionPrice} เหรียญ`;
    }
  } else if (!risky) {
    const heal = Math.min(shrine.heal, maxHp(p) - p.hp);
    p.hp += heal;
    detail = heal ? `ฟื้น ${heal} HP` : "พลังชีวิตเต็ม";
  } else {
    p.hp -= shrine.offering;
    xp(p, shrine.xp);
    detail = `สละ ${shrine.offering} HP · +${shrine.xp} XP`;
  }
  if (p.level > level) detail += ` · ขึ้นเลเวล ${p.level}`;
  recordLanding(g, p, FATE_NAMES[id], detail, "fate");
  g.phase = "end";
}
function land(g: Game, rng: Rng) {
  const p = g.players[g.turn];
  const node = MAP[p.pos];
  const kind = node.kind;
  log(g, `${p.name} ถึง ${node.name}`);
  if (kind === "shop") {
    const seal = visitSealedShop(g,p);
    if (seal) {
      recordLanding(g,p,seal === "blocked" ? "ร้านถูกปิด" : "โล่กันแกล้งช่วยเปิดทาง",g.lastSabotageEvent!.message);
      g.phase = seal === "blocked" ? "end" : "shop";
      return;
    }
  }
  if (kind === "event") {
    resolveFate(g, p, rng);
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
  const index = treasureTable(g.players[g.turn].pos).findIndex((entry) => {
    cutoff += entry.chance;
    return ticket < cutoff;
  });
  g.treasureSpin = { index, startedAt: now, endsAt: now + TREASURE_SPIN_MS };
}
function settleTreasure(g: Game, index: number) {
  const p = g.players[g.turn];
  const { name, contents } = treasureTable(p.pos)[index];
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
function questEvent(g: Game, player: Player, event: Parameters<typeof progressSecretQuest>[1]) {
  const completed = progressSecretQuest(player, event);
  if (completed) log(g, completed);
  const contract = progressComeback(g,player,event);
  if (contract) log(g,contract);
}
function settleBattle(g: Game, now: number, rng: Rng) {
  const b = g.battle!;
  const p = g.players[g.turn];
  const foe = b.target ? g.players.find((q) => q.id === b.target) : undefined;
  const left = b.choices[p.id];
  const right: BattleChoice = foe ? b.choices[foe.id] : { type: b.intent?.stance ?? "attack" };
  const a = left.type;
  const d = right.type;
  const leftSkill = left.skill === undefined ? undefined : skillStats(p, left.skill);
  const rightSkill = foe && right.skill !== undefined ? skillStats(foe, right.skill) : undefined;
  const enemyId=foe?.id;
  const leftPlan=planJobAction(p,left,jobState(b,p.id),jobState(b,enemyId),right,foe?.id);
  const rightPlan=foe
    ? planJobAction(foe,right,jobState(b,foe.id),jobState(b,p.id),left,p.id)
    : beginJobPlan(b.intent?.effect==="cleanse"?{}:jobState(b,enemyId),right,b.name);
  if(!foe && b.intent?.effect==='burn' && a!=='guard')rightPlan.target.burn={turns:2,potency:6};
  if(!foe && b.intent?.effect==='cleanse'){rightPlan.cleanse=true;rightPlan.dot=0;rightPlan.power=1;}
  finishJobStates(b,p,enemyId,leftPlan,rightPlan);
  p.pathEnergy=Math.min(3,(p.pathEnergy??0)+leftPlan.energyGain);
  if(foe)foe.pathEnergy=Math.min(3,(foe.pathEnergy??0)+rightPlan.energyGain);
  const attackerHp = p.hp;
  const defenderHp = foe?.hp ?? b.hp;
  const damage = (
    who: Player,
    choice: FightChoice,
    defense: number,
    skill: typeof leftSkill,
    reduction: number,
    plan: typeof leftPlan,
  ) => {
    const trait = JOB_TRAITS[who.job];
    const path = playerJobPath(who);
    const prepared = !!b.prepared?.[who.id];
    const healthLimit=plan.hpCap??maxHp(who);
    who.hp=Math.min(who.hp,healthLimit);
    who.cooldown = Math.max(0,who.cooldown-1);
    if (choice === "guard") {
      who.hp = Math.min(healthLimit, who.hp + Math.round(((trait.guardHeal ?? 0)+plan.heal)*plan.healFactor));
      if (trait.preparePower) (b.prepared ??= {})[who.id] = true;
      return Math.max(0,plan.bonus);
    }
    if (b.prepared) delete b.prepared[who.id];
    if (who.relic === "vampiric") who.hp = Math.min(healthLimit, who.hp + Math.round(5*plan.healFactor));
    const missing = Math.max(0, 1 - who.hp / maxHp(who));
    const power = 1 + (path?.power ?? 0) + missing * (trait.missingPower ?? 0) +
      (prepared ? trait.preparePower ?? 0 : 0) + (skill ? trait.skillPower ?? 0 : 0);
    const pierce = (who.weaponEffect === "piercing" ? 4 : 0) + (skill?.pierce ?? 0) + (path?.pierce ?? 0) +
      (b.exchange === 0 ? trait.firstPierce ?? 0 : 0);
    if (skill) who.hp = Math.max(1,who.hp-plan.cost);
    const healing=plan.heal+(skill?(skill.heal??0)+(trait.skillHeal??0)+(path?.skillHeal??0):0);
    who.hp = Math.min(healthLimit, who.hp + Math.round(healing*plan.healFactor));
    return Math.max(
      1,
      Math.round(
        (attackPower(who) * (skill?.power ?? 1) * power * plan.power + plan.bonus + random(rng, 7) -
          Math.max(0, defense - pierce)) * reduction,
      ),
    );
  };
  const matchup = (choice: FightChoice, opponent: FightChoice, skill: typeof leftSkill, ward = 0) => {
    if (choice === "break") return (opponent === "guard" ? 1.7 : 0.65) * (1 - ward);
    if (opponent === "guard") return (0.35 + (skill?.guardBreak ?? 0)) * (1 - ward);
    return (1 - ward) * (choice === "attack" && opponent === "break" ? 1.2 : 1);
  };
  let hit = damage(
    p, a, foe ? JOBS[foe.job].defense + foe.armor * 4 : b.defense, leftSkill,
    matchup(a, d, leftSkill, rightPlan.ward || rightSkill?.ward) *
      (1 - (foe ? playerJobPath(foe)?.ward ?? 0 : 0)) * (foe ? equipmentWard(foe) : 1), leftPlan,
  );
  const town=b.kind==='town'?g.towns[p.pos]:undefined;
  if(town?.ward && town.owner!==p.id){const absorbed=Math.min(town.ward,hit);hit-=absorbed;town.ward-=absorbed;leftPlan.messages.push(`เกราะเมืองรับ ${absorbed} · เหลือ ${town.ward}`);}
  const playerProtection = (1 - (playerJobPath(p)?.ward ?? 0)) * equipmentWard(p);
  const counter = foe
    ? damage(foe, d, JOBS[p.job].defense + p.armor * 4, rightSkill,
      matchup(d, a, rightSkill, leftPlan.ward || leftSkill?.ward) * playerProtection, rightPlan)
    : d === "guard" ? 0 : Math.max(1, Math.round(
      (b.attack + (b.intent?.bonus ?? 0) + random(rng, 6) - JOBS[p.job].defense - p.armor * 4) *
      (d === "break" ? (a === "guard" ? 1.7 : 0.65) : a === "guard" ? 0.25 : a === "break" ? 1.2 : 1) * (1 - (leftPlan.ward || leftSkill?.ward || 0)) *
      rightPlan.power *
      (b.townWard ? 0.8 : 1) * playerProtection,
    ));
  const countered = !!foe || (b.hp > hit + rightPlan.dot && d !== "guard");
  const attackerDeferred=Math.round((countered?counter:0)*leftPlan.defer);
  const defenderDeferred=foe?Math.round(hit*rightPlan.defer):0;
  if(attackerDeferred)leftPlan.state.bleed=(leftPlan.state.bleed??0)+attackerDeferred;
  if(defenderDeferred)rightPlan.state.bleed=(rightPlan.state.bleed??0)+defenderDeferred;
  const attackerImpact=Math.min(p.hp,countered?counter-attackerDeferred:0);
  const defenderImpact=Math.min(foe?.hp??b.hp,hit-defenderDeferred);
  const directToAttacker = attackerImpact+Math.min(p.hp-attackerImpact,leftPlan.dot);
  const directToDefender = defenderImpact+Math.min((foe?.hp??b.hp)-defenderImpact,rightPlan.dot);
  const attackerHealing = Math.min(combatMaxHp(p,b)-(p.hp-directToAttacker),
    Math.round((
    leechHealing(p, defenderImpact, p.hp-directToAttacker) +
    (p.hp > directToAttacker && p.job === "druid" && leftPlan.state.form === "wolf" ? Math.round(defenderImpact*0.2) : 0))*leftPlan.healFactor));
  const defenderHealing = foe ? Math.min(combatMaxHp(foe,b)-(foe.hp-directToDefender),
    Math.round((
    leechHealing(foe, attackerImpact, foe.hp-directToDefender) +
    (foe.hp > directToDefender && foe.job === "druid" && rightPlan.state.form === "wolf" ? Math.round(attackerImpact*0.2) : 0))*rightPlan.healFactor)) : 0;
  const attackerReflected = Math.min((foe ? thornsDamage(foe, defenderImpact) : 0) +
    Math.round(defenderImpact*rightPlan.reflect), p.hp-directToAttacker+attackerHealing);
  const defenderReflected = Math.min(thornsDamage(p, attackerImpact) +
    Math.round(attackerImpact*leftPlan.reflect),
    (foe?.hp ?? b.hp)-directToDefender+defenderHealing);
  let attackerAfter=Math.max(0,p.hp-directToAttacker+attackerHealing-attackerReflected);
  let defenderAfter=Math.max(0,(foe?.hp ?? b.hp)-directToDefender+defenderHealing-defenderReflected);
  if (attackerAfter === 0 && leftPlan.state.salvation) {
    attackerAfter=Math.ceil(combatMaxHp(p,b)*0.2); delete leftPlan.state.salvation;
    leftPlan.messages.push(`${p.name} · พรคืนชีพช่วยรอดตาย`);
  }
  if (foe && defenderAfter === 0 && rightPlan.state.salvation) {
    defenderAfter=Math.ceil(combatMaxHp(foe,b)*0.2); delete rightPlan.state.salvation;
    rightPlan.messages.push(`${foe.name} · พรคืนชีพช่วยรอดตาย`);
  }
  if (p.job === "berserker" && directToAttacker>0) leftPlan.state.fury=Math.min(5,(leftPlan.state.fury ?? 0)+1);
  if (foe?.job === "berserker" && directToDefender>0) rightPlan.state.fury=Math.min(5,(rightPlan.state.fury ?? 0)+1);
  const matchupResult = (a === "break" && d === "guard") || (d === "break" && a === "guard")
    ? "เจาะการ์ดสำเร็จ!"
    : (a === "attack" && d === "break") || (d === "attack" && a === "break")
      ? "จับจังหวะทลายการ์ด · โจมตีแรงขึ้น!" : undefined;
  const tacticalResult=[matchupResult,...leftPlan.messages,...rightPlan.messages].filter(Boolean).join(" · ") || undefined;
  const outcome = (message: string) => tacticalResult ? `${message} · ${tacticalResult}` : message;
  const exchange: CombatExchange = {
    revision: g.revision + 1,
    node: p.pos,
    kind: b.kind,
    art: b.art,
    result: tacticalResult,
    attacker: {
      id: p.id,
      name: p.name,
      job: p.job,
      choice: a,
      skillName: left.skill === undefined ? undefined : pathSkillInfo(p,left.skill).name,
      hpBefore: attackerHp,
      hpAfter: attackerAfter,
      maxHp: combatMaxHp(p,b),
      damage: directToAttacker,
      healing: attackerHealing + Math.max(0,p.hp-attackerHp+leftPlan.cost) + (attackerAfter>0 && p.hp-directToAttacker+attackerHealing-attackerReflected<=0 ? attackerAfter : 0),
      reflectedDamage: attackerReflected,
    },
    defender: {
      id: foe?.id,
      name: foe?.name ?? b.name,
      job: foe?.job,
      choice: countered || d === "guard" ? d : undefined,
      skillName: foe && right.skill !== undefined ? pathSkillInfo(foe,right.skill).name : undefined,
      hpBefore: defenderHp,
      hpAfter: defenderAfter,
      maxHp: foe ? combatMaxHp(foe,b) : b.maxHp,
      damage: directToDefender,
      healing: defenderHealing + (foe ? Math.max(0,foe.hp-defenderHp+rightPlan.cost) : 0) + (defenderAfter>0 && (foe?.hp ?? b.hp)-directToDefender+defenderHealing-defenderReflected<=0 ? defenderAfter : 0),
      reflectedDamage: defenderReflected,
    },
  };
  g.lastExchange = exchange;
  if (b.kind === "boss") {
    g.bossDamage ??= {};
    const dealt = exchange.defender.damage + (exchange.defender.reflectedDamage ?? 0);
    const prior = Object.hasOwn(g.bossDamage!, p.id) ? g.bossDamage![p.id] : 0;
    Object.defineProperty(g.bossDamage, p.id, { value: prior + dealt, writable: true, enumerable: true, configurable: true });
    p.coins += dealt;
  }
  p.hp = exchange.attacker.hpAfter;
  if (b.kind === "monster" && MAP[p.pos].district === 2 && directToAttacker > 0)
    p.slow = Math.max(p.slow,1);
  if (foe) {
    foe.hp = exchange.defender.hpAfter;
  } else {
    b.hp = exchange.defender.hpAfter;
    if (b.kind !== "pvp") {
      if (b.hp <= 0) delete g.wounded[p.pos];
      else if (directToDefender + defenderReflected > 0) g.wounded[p.pos] = {
        kind: b.kind, name: b.name, art: b.art,
        hp: b.hp, maxHp: b.maxHp, attack: b.attack, defense: b.defense, reward:b.reward,
      };
    }
  }
  b.segmentExchanges = (b.segmentExchanges ?? b.exchange) + 1;
  b.exchange++;
  log(g, `${p.name} ทำ ${exchange.defender.damage} ดาเมจ · รับ ${exchange.attacker.damage} · ยก ${b.segmentExchanges}/3`);
  if (foe) {
    if (p.hp <= 0 || foe.hp <= 0) {
      if (p.hp > 0 && foe.hp <= 0) {
        const gold = duelReward(foe);
        foe.coins -= gold;
        p.coins += gold;
        dropCargo(g,foe,p);
        questEvent(g, p, {kind:"duel", target:foe.id});
        exchange.result = outcome(`${p.name} ชนะดวล +${gold} เหรียญ`);
      } else if (foe.hp > 0 && p.hp <= 0) {
        const gold = duelReward(p);
        p.coins -= gold;
        foe.coins += gold;
        dropCargo(g,p,foe);
        questEvent(g, foe, {kind:"duel", target:p.id});
        exchange.result = outcome(`${foe.name} ชนะดวล +${gold} เหรียญ`);
      } else exchange.result = outcome("ดวลเสมอ");
      log(g, exchange.result);
      if (p.hp <= 0) exchange.result += ` · ${knockOut(g, p, rng)}`;
      if (foe.hp <= 0) exchange.result += ` · ${knockOut(g, foe, rng)}`;
      releaseDuelClock(g, now);
      delete g.battle;
      g.phase = "end";
      return;
    }
  } else if (b.kind !== "pvp" && b.hp <= 0) {
    g.pendingBattles = g.pendingBattles?.filter(saved => saved.node !== p.pos || saved.battle.kind !== b.kind);
    const { coins: reward, xp: earnedXp } = b.reward??encounterRewards(b.kind,p.pos,g);
    const fallen = p.hp <= 0;
    p.coins += reward;
    xp(p, earnedXp);
    if (fallen) p.hp = 0;
    if (b.kind === "cityBoss") {
      g.towns[p.pos] = { owner: p.id, level: g.cityBoss!.level };
      delete g.cityBoss;
      p.sigils = (p.sigils ?? 0) + 1;
      questEvent(g,p,{kind:"cityBoss",node:p.pos});
      exchange.result = outcome(`ปราบโกเลมทมิฬและยึด${MAP[p.pos].name} · +${reward} เหรียญ · +${earnedXp} XP`);
    } else if (b.kind === "town") {
      g.towns[p.pos] = { owner: p.id, level: g.towns[p.pos]?.level ?? 1 };
      exchange.result = outcome(`ยึดเมืองสำเร็จ · ${MAP[p.pos].name} · +${reward} เหรียญ`);
    } else if (b.kind === "boss") {
      g.bossWinner = p.id;
      p.crowns++;
      exchange.result = outcome(`${p.name} พิชิตราชามังกรและชนะเกม!`);
      finish(g, now, exchange.result);
      return;
    } else {
      p.monsterWins = (p.monsterWins ?? 0) + 1;
      if (p.monsterWins === 3) p.sigils = (p.sigils ?? 0) + 1;
      const woodland=woodlandReward(p,p.pos);
      exchange.result = outcome(`ชนะการต่อสู้ · +${reward} เหรียญ · +${earnedXp} XP${p.monsterWins === 3 ? " · ได้ตราผู้ท้าชิง!" : ""}${woodland ? ` · ${woodland}` : ""}`);
    }
    if (b.kind === "town" || b.kind === "cityBoss")
      questEvent(g, p, {kind:"capture", district:MAP[p.pos].district});
    if (b.kind === "monster" || b.kind === "cityBoss")
      questEvent(g, p, {kind:"kill", art:b.art});
    if (p.hp <= 0) exchange.result += ` · ${knockOut(g, p, rng)}`;
    log(g, exchange.result);
    delete g.battle;
    g.phase = "end";
    return;
  } else if (p.hp <= 0) {
    exchange.result = outcome(knockOut(g, p, rng));
    delete g.battle;
    g.phase = "end";
    return;
  }
  if (b.segmentExchanges >= 3) {
    exchange.result = outcome(`ครบ 3 ยก · สู้ต่อในเทิร์นถัดไป${b.kind === "pvp" ? "" : ` · ${b.name} เหลือ ${b.hp}/${b.maxHp} HP`}`);
    log(g, exchange.result);
    pauseBattle(g, now);
    return;
  }
  b.choices = {};
  b.intent = monsterIntent(b.art, b.exchange % 3, b.hp, b.maxHp);
  b.deadline = b.kind === "pvp" ? 0 : Math.min(g.turnEnds, now + PVE_CHOICE_MS);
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
  const untimedDuel = g.phase === "combat" && g.battle?.kind === "pvp";
  requireOk(untimedDuel || now < g.deadline, "หมดเวลาแมตช์");
  requireOk(untimedDuel || now <= g.turnEnds, "หมดเวลาเทิร์น");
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
    case "move": {
      requireOk(
        g.phase === "move" && g.destinations.includes(a.node),
        "เลือกช่องที่ไฮไลต์เท่านั้น",
      );
      const defaultPath=routeTo(p.pos,a.node,g.dice) ?? [];
      requireOk(a.path===undefined || (Array.isArray(a.path) && routeOptions(p.pos,a.node,g.dice)
        .some(path=>path.length===a.path!.length&&path.every((node,index)=>node===a.path![index]))),"เส้นทางต้องต่อกันจริงและใช้ก้าวเท่าลูกเต๋า");
      const path=a.path ?? defaultPath;
      g.lastMove={player:p.id,start:p.pos,path:[...path],revision:g.revision+1};
      p.pos=a.node;
      if(routeAmbush(g.lastMove.start,path)){
        const damage=Math.max(0,Math.min(INNER_ROAD_DAMAGE,p.hp-1));
        p.hp-=damage;
        recordLanding(g,p,"ด่านอสูรสะพานลัด",`เสีย ${damage} HP · ด่านตรวจหนึ่งครั้งต่อการเดิน`);
      }
      triggerRouteTraps(g,p,path);
      g.destinations = [];
      land(g, rng);
      break;
    }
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
        requireOk(!pendingBattleFor(g,q.id), "ผู้เล่นนี้ยังติดการต่อสู้เดิมอยู่");
        beginFight(g, "pvp", now, q.id);
      } else if (kind === "town") {
        requireOk(g.towns[p.pos]?.owner !== p.id);
        beginFight(g, cityEncounter(g, p.pos), now);
      } else if (kind === "boss") {
        requireOk(canChallengeBoss(p), `ต้องเลเวล ${BOSS_MIN_LEVEL} และมีตราผู้ท้าชิง · ชนะมอนสเตอร์ 3 ครั้งหรือปราบบอสเมือง`);
        beginFight(g, "boss", now);
      } else {
        requireOk(kind === "forest");
        beginFight(g, "monster", now);
      }
      break;
    }
    case "openTreasure":
      requireOk(g.phase === "treasure" && now < g.turnEnds, "ตอนนี้ไม่มีหีบให้เปิด");
      spinTreasure(g, now, rng);
      break;
    case "retreat": {
      const battle = g.battle;
      requireOk(g.phase === "combat" && battle && battle.kind !== "pvp" && (battle.segmentExchanges ?? battle.exchange) > 0,
        "พักการต่อสู้ได้หลังปะทะอย่างน้อยหนึ่งยก");
      const result = `พักการต่อสู้ · ${battle.name} เหลือ ${battle.hp}/${battle.maxHp} HP · เทิร์นถัดไปต้องสู้ต่อ`;
      if (g.lastExchange) g.lastExchange.result = result;
      pauseBattle(g, now);
      log(g, result);
      break;
    }
    case "pay": {
      requireOk(g.phase === "encounter" && MAP[p.pos].kind === "town");
      const town = g.towns[p.pos];
      requireOk(town && town.owner !== p.id);
      const owner = g.players.find((q) => q.id === town.owner)!;
      const fee = Math.min(p.coins, townToll(p, town.level));
      p.coins -= fee;
      owner.coins += fee;
      log(g, `จ่ายค่าผ่านทาง ${fee} เหรียญ`);
      g.phase = "end";
      break;
    }
    case "pathAction": {
      const result=executePathAction(g,p,a);
      if(result.ambushTarget)beginFight(g,'pvp',now,result.ambushTarget);
      break;
    }
    case "fight": {
      requireOk(g.phase === "combat" && g.battle);
      requireOk(a.exchange === undefined || a.exchange === g.battle.exchange, "ยกนี้จบแล้ว กรุณาเลือกใหม่");
      requireOk(["attack", "guard", "skill", "break"].includes(a.choice));
      const who = g.players.find((q) => q.id === userId)!;
      requireOk(!g.battle.choices[userId], "เลือกแล้ว รอคู่ต่อสู้");
      const availableOptions=pathOptions(who);
      requireOk(a.option===undefined || availableOptions.some(option=>option.value===a.option),'ตัวเลือกสายพัฒนานี้ใช้ไม่ได้');
      const selected: BattleChoice = { type: a.choice, ...(a.option!==undefined?{option:a.option}:{}) };
      if (a.choice === "skill") {
        const slot = a.skill === undefined ? 0 : a.skill;
        requireOk(isSkillSlot(slot) && who.level >= SKILL_TREE[who.job][slot].unlock, "สกิลนี้ยังไม่ปลดล็อก");
        const unavailable=jobSkillUnavailable(who,g.battle,slot);
        requireOk(!unavailable,unavailable);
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
    case "acceptContract": {
      requireOk(g.phase === "roll", "รับสัญญาได้ก่อนทอยในเทิร์นของตัวเอง");
      requireOk(a.kind === "bounty" || a.kind === "hunt", "เลือกสัญญาที่มีให้");
      const offer = comebackOffer(g,p);
      requireOk(!offer.disabled,offer.disabled);
      requireOk(a.kind !== "hunt" || !!g.cityBoss,"ยังไม่มีบอสเมืองให้รับงานล่า");
      p.comebackContract = {kind:a.kind,expiresRound:g.round+3,
        ...(a.kind === "bounty" ? {target:offer.leader.id} : {node:g.cityBoss!.node})};
      log(g,`${p.name} รับสัญญา${a.kind === "bounty" ? `ค่าหัว ${offer.leader.name}` : "ล่าบอสเมือง"} · หมดอายุเมื่อเริ่มรอบ ${g.round+3}`);
      break;
    }
    case "choosePath": {
      requireOk(g.phase === "roll" && p.level >= 3, "เลือกสายพัฒนาได้ตั้งแต่เลเวล 3 ก่อนทอย");
      requireOk(a.path === 0 || a.path === 1, "เลือกสายพัฒนาที่มีให้");
      requireOk(p.jobPath === undefined, "เลือกสายพัฒนาแล้ว");
      p.jobPath = a.path;
      log(g, `${p.name} เลือกสาย ${playerJobPath(p)!.name}`);
      break;
    }
    case "upgradeSkill": {
      requireOk(g.phase === "roll" && isSkillSlot(a.skill) && canUpgradeSkill(p, a.skill), "ยังอัปสกิลนี้ไม่ได้");
      p.skillRanks ??= [1, 1];
      p.skillRanks[a.skill]++;
      log(g, `${p.name} อัป ${SKILL_TREE[p.job][a.skill].name} เป็นแรงก์ ${p.skillRanks[a.skill]}`);
      break;
    }
    case "townService": {
      requireOk(g.phase === "encounter", "ใช้บริการได้ตอนหยุดในเมืองเท่านั้น");
      const option = townServiceOptions(g, p).find((option) =>
        option.service === a.service && option.target === a.target);
      requireOk(option, "เมืองนี้ไม่มีบริการที่เลือก");
      requireOk(!option.disabled, option.disabled);
      const town = g.towns[p.pos];
      const owner = g.players.find((owner) => owner.id === town.owner);
      requireOk(owner, "ไม่พบเจ้าของเมือง");
      p.coins -= option.total;
      if (owner.id !== p.id) owner.coins += option.toll;
      let result = option.detail;
      switch (a.service) {
        case "weapon":
        case "armor":
          p[a.service]++;
          break;
        case "potion":
        case "dice":
        case "curse":
          p.items.push(a.service);
          break;
        case "heal":
          p.hp = maxHp(p);
          break;
        case "supplies": {
          const healed = Math.min(25, maxHp(p) - p.hp);
          p.hp += healed;
          p.items.push("potion");
          result = `รับยาฟื้นพลัง 1 ชิ้น · ฟื้น ${healed} HP`;
          break;
        }
        case "ward":
          p.townWard = true;
          break;
        case "study": {
          const level = p.level;
          p.observatoryRound = g.round;
          xp(p, 2);
          result = `รับ 2 XP${p.level > level ? ` · ขึ้นเลเวล ${p.level}` : ""}`;
          break;
        }
        case "forecast":
          if(g.worldForecast?.round!==g.round+1)g.worldForecast=planWorldEvent(g,g.round+1,rng);
          p.forecast=structuredClone(g.worldForecast);
          result=`รับคำพยากรณ์ส่วนตัวสำหรับรอบ ${g.round+1} · เปิดดูในคู่มือแผนที่`;
          break;
        case "ferry":
          p.pos = option.target!;
          break;
      }
      g.phase = "end";
      recordLanding(g, p, option.title,
        `${result} · จ่าย ${option.total} เหรียญ${option.toll ? ` (รวมค่าผ่านทาง ${option.toll})` : " · ส่วนลดเจ้าของเมือง 50%"}`);
      break;
    }
    case "buyEnchantment": {
      requireOk(g.phase === "shop" && (a.slot === "weapon" || a.slot === "armor"));
      const catalog = a.slot === "weapon" ? WEAPON_EFFECTS : ARMOR_EFFECTS;
      requireOk(typeof a.effect === "string" && Object.hasOwn(catalog, a.effect), "เลือกคุณสมบัติที่มีให้");
      requireOk(p[a.slot] >= 1, "ต้องมีอุปกรณ์ระดับ 1 ก่อนลงอาคม");
      const key = a.slot === "weapon" ? "weaponEffect" : "armorEffect";
      requireOk(p[key] !== a.effect, "ใช้อาคมนี้อยู่แล้ว");
      requireOk(p.coins >= ENCHANTMENT_PRICE, "เหรียญไม่พอ");
      p.coins -= ENCHANTMENT_PRICE;
      if (a.slot === "weapon") p.weaponEffect = a.effect as Player["weaponEffect"];
      else p.armorEffect = a.effect as Player["armorEffect"];
      const name = Object.getOwnPropertyDescriptor(catalog, a.effect)!.value.name;
      log(g, `${p.name} ลงอาคม ${name} · จ่าย ${ENCHANTMENT_PRICE} เหรียญ`);
      break;
    }
    case "buyRelic": {
      requireOk(g.phase === "shop" && validRelic(a.relic), "เลือกเครื่องรางจากร้านพเนจร");
      requireOk(p.relic !== a.relic, "สวมเครื่องรางนี้อยู่แล้ว");
      requireOk(p.coins >= RELIC_PRICE, "เหรียญไม่พอ");
      p.coins -= RELIC_PRICE;
      p.relic = a.relic;
      log(g, `${p.name} สวม${RELICS[a.relic].name} · จ่าย ${RELIC_PRICE} เหรียญ`);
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
        requireOk(Object.hasOwn(ITEMS,a.item));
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
      requireOk(g.phase === "roll" && !g.usedItem && Object.hasOwn(ITEMS,a.item) && p.items.includes(a.item));
      if (a.item === "dice")
        requireOk(Number.isInteger(a.value) && a.value! >= 1 && a.value! <= 6);
      if (a.item !== "potion" && a.item !== "dice")
        usePrankItem(g,p,a.item,a.target,a.node);
      p.items.splice(p.items.indexOf(a.item),1);
      g.usedItem = true;
      if (a.item === "potion") p.hp = Math.min(maxHp(p),p.hp+50);
      if (a.item === "dice") {
        g.dice = Math.max(1,a.value!-p.slow);
        p.slow = 0;
        g.destinations = destinations(p.pos,g.dice);
        g.phase = g.destinations.length ? "move" : "end";
      }
      log(g,`${p.name} ใช้ ${ITEMS[a.item].name}`);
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
        const cost = Math.min(p.coins, townToll(p, t.level));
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
function preferredTownService(g: Game, p: Player, node = p.pos) {
  return townServiceOptions(g, p, node).find((option) => {
    if (option.disabled) return false;
    switch (option.service) {
      case "heal": return p.hp < maxHp(p) * 0.65;
      case "supplies": return p.hp < maxHp(p) * 0.8 && p.items.length < 2;
      case "weapon": return true;
      case "armor": return p.weapon >= 1;
      case "study": return (xpToNextLevel(p.level) ?? Infinity) - p.xp <= 2;
      case "ward": return p.level >= BOSS_MIN_LEVEL;
      case "potion": return p.hp < maxHp(p) * 0.6 && p.items.length < 2;
      default: return false;
    }
  });
}
function preferredPrank(g: Game, p: Player): Action | undefined {
  if (g.usedItem) return;
  if (p.items.includes("dispel") && (p.slow>0 || g.incomeHeists?.some(h=>h.victim===p.id)))
    return {type:"item",item:"dispel",target:p.id};
  if (p.items.includes("ward") && !p.prankShield) return {type:"item",item:"ward"};
  for (const item of ["heist","curse","seal","trap"] as const) {
    if (!p.items.includes(item)) continue;
    const targets = prankTargets(g,p,item);
    const target = targets.find(t=> t.node === undefined || MAP[t.node].links.some(n=>g.players.some(v=>v.id!==p.id&&v.pos===n))) ?? targets[0];
    if (target) return {type:"item",item,target:target.target,node:target.node};
  }
}
function preferredPathAction(g: Game, p: Player): Extract<Action,{type:"pathAction"}> | undefined {
  const options=pathActionOptions(g,p).filter(option=>!option.disabled);
  const selected=options.find(option=>{
    switch(option.command) {
      case 'useSite': return p.hp<maxHp(p)*0.7;
      case 'sellCargo': return true;
      case 'loadCargo': return p.coins>=500;
      case 'fortify': return true;
      case 'buildShrine': case 'plantGrove': return p.coins>=600 && ['town','shop'].includes(MAP[p.pos].kind);
      case 'harvest': return (p.pathEnergy??0)<2 && p.hp<maxHp(p)*0.6;
      case 'mark': return p.pathTarget!==option.target;
      case 'ambush': return p.hp>maxHp(p)*0.8 && g.players.some(target=>target.id===option.target&&target.hp<p.hp);
      case 'trap': return p.coins>=700 && g.players.some(target=>target.id!==p.id&&MAP[target.pos].links.includes(option.node!));
      default: return false;
    }
  });
  return selected?{type:'pathAction',command:selected.command,node:selected.node,target:selected.target}:undefined;
}
export function autoAction(g: Game, now: number, rng: Rng, resolveBoth = true) {
  if (g.phase === "finished") return;
  if (g.treasureSpin) {
    advanceTimeout(g, now, rng);
    return;
  }
  if (now >= g.deadline && !isUntimedDuel(g)) {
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
  const pathAction=preferredPathAction(g,p);
  if(pathAction){act(g,p.id,pathAction,Math.min(now,g.turnEnds),rng);return;}
  if (g.phase === "roll") {
    const prank = preferredPrank(g,p);
    const contract = comebackOffer(g,p);
    const upgrade = ([0, 1] as const).find((slot) => canUpgradeSkill(p, slot));
    a = p.level >= 3 && p.jobPath === undefined ? { type: "choosePath", path: p.hp < maxHp(p) * 0.5 ? 1 : 0 } :
      upgrade !== undefined ? { type: "upgradeSkill", skill: upgrade } :
      !contract.disabled && p.weapon>=1 ? {type:"acceptContract",kind:g.cityBoss ? "hunt" : "bounty"} :
      prank ?? (p.hp < maxHp(p) * 0.55 && p.items.includes("potion") && !g.usedItem
        ? { type: "item", item: "potion" }
        : { type: "roll" });
  } else if (g.phase === "move") {
    const priority = (node: number) => {
      if (node === BOSS_TILE_ID) return bossReady ? 6 : -1;
      if (node === cityBoss?.node) return cityBossReady ? 5 : -1;
      const contract = p.comebackContract;
      if (contract?.kind === "bounty" && contract.expiresRound>g.round &&
        g.players.some(v=>v.id===contract.target&&v.pos===node&&v.recoveryTurns===undefined) &&
        ["town","forest"].includes(MAP[node].kind) && p.hp>=maxHp(p)*0.7) return 4.5;
      if (p.secretQuest?.id === "hunter" && !p.secretQuest.completed && MAP[node].kind === "forest" &&
        !p.secretQuest.species.includes(pveOpponent(g,"monster",node).art!)) return 2.5;
      if (MAP[node].kind === "heal" && p.hp < 50) return 4;
      if (preferredTownService(g, p, node)) return 3.5;
      return MAP[node].kind === "town" && !g.towns[node] ? 3 : 0;
    };
    const preferred = g.destinations.slice().sort((a, b) => priority(b) - priority(a));
    const node=preferred[0];
    const danger=(path:number[])=>Number(routeAmbush(p.pos,path))*INNER_ROAD_DAMAGE+
      (g.traps??[]).filter(trap=>trap.by!==p.id&&trap.expiresRound>g.round&&path.includes(trap.node)).length*25;
    const paths=routeOptions(p.pos,node,g.dice).sort((left,right)=>danger(left)-danger(right));
    a = { type: "move", node, path:paths[0] };
  } else if (g.phase === "treasure") {
    a = { type: p.bot && now < g.turnEnds ? "openTreasure" : "end" };
  } else if (g.phase === "encounter") {
    const t = g.towns[p.pos];
    const service = preferredTownService(g, p);
    const target = ["town","forest"].includes(MAP[p.pos].kind) &&
      p.comebackContract?.kind === "bounty" && p.comebackContract.expiresRound>g.round
      ? g.players.find(v=>v.id===p.comebackContract!.target&&v.pos===p.pos&&v.recoveryTurns===undefined&&!pendingBattleFor(g,v.id)) : undefined;
    a = target && p.hp>=maxHp(p)*0.7 ? {type:"challenge",target:target.id} : service ? { type: "townService", service: service.service, target: service.target } :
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
    if (!b.choices[p.id] && (b.kind !== "pvp" || p.bot))
      act(
        g,
        p.id,
        b.intent?.stance === "guard" ? { type: "fight", choice: "break" } : autoFight(p,b),
        b.kind === "pvp" ? now : Math.min(now, g.turnEnds),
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
          autoFight(q,b),
          b.kind === "pvp" ? now : Math.min(now, g.turnEnds),
          rng,
        );
    }
    return;
  } else if (g.phase === "shop")
    a =
      p.weapon>=1 && !p.weaponEffect && p.coins>=360 ? {type:"buyEnchantment",slot:"weapon",effect:"leech"} :
      p.armor>=1 && !p.armorEffect && p.coins>=360 ? {type:"buyEnchantment",slot:"armor",effect:"thorns"} :
      !p.relic && p.weapon >= 1 && p.coins >= 400
        ? { type: "buyRelic", relic: p.hp < maxHp(p) * 0.7 ? "vampiric" : "guardian" }
        : p.level >= BOSS_MIN_LEVEL && p.weapon >= 1 && p.armor < 2 && p.coins >= (p.armor + 1) * 180
        ? { type: "buy", item: "armor" }
        : p.weapon < 3 && p.coins >= (p.weapon + 1) * 180
        ? { type: "buy", item: "weapon" }
        : p.items.length < 2 && p.coins >= 160
          ? { type: "buy", item: "potion" }
          : { type: "end" };
  else a = { type: "end" };
  act(g, p.id, a, Math.min(now, g.turnEnds), rng);
}
export function autoFight(p: Player, battle?: Battle): Extract<Action, { type: "fight" }> {
  if (p.cooldown > 0) return { type: "fight", choice: "guard" };
  const state = battle ? jobState(battle, p.id) : {};
  let preferred: SkillSlot = 1;
  switch (p.job) {
    case "gunslinger":
      if ((state.ammo ?? 3) < 2) return { type: "fight", choice: "guard", ...(p.jobPath===0?{option:"reload" as const}:{}) };
      break;
    case "knight":
      if (battle && !state.resolve) return { type: "fight", choice: "guard" };
      preferred = 0;
      break;
    case "paladin":
      if (battle && state.vow) return { type: "fight", choice: "guard" };
      preferred = state.conviction ? 1 : 0;
      break;
    case "monk":
      if (battle && (state.combo ?? 0) < 2)
        return { type: "fight", choice: state.previous === "attack" ? "guard" : "attack" };
      break;
    case "berserker":
      preferred = state.fury && p.hp < maxHp(p) * 0.65 ? 1 : 0;
      break;
    case "cleric":
      preferred = p.hp < maxHp(p) * 0.35 && !state.salvationUsed ? 1 : 0;
      break;
    case "mage":
    case "ranger":
    case "assassin":
    case "warlock": {
      const enemyId = battle?.kind === "pvp"
        ? Object.keys(battle.jobStates ?? {}).find(id => id !== p.id) : undefined;
      const opponent = battle ? jobState(battle, enemyId) : {};
      const primingStatus = { mage: "burn", ranger: "snare", assassin: "poison", warlock: "curse" } as const;
      preferred = opponent[primingStatus[p.job]] ? 1 : 0;
      break;
    }
    case "druid":
      preferred = p.hp < maxHp(p) * 0.5 ? 0 : 1;
      if (state.form === (preferred === 0 ? "bear" : "wolf"))
        return { type: "fight", choice: "attack" };
      break;
  }
  const slots: SkillSlot[] = [preferred, preferred === 0 ? 1 : 0];
  const skill = slots.find(slot => p.level >= SKILL_TREE[p.job][slot].unlock &&
    (!battle || !jobSkillUnavailable(p, battle, slot)));
  if (skill === undefined) return { type: "fight", choice: "attack" };
  const options=pathOptions(p);
  let option=options[0]?.value;
  if(p.job==='mage'&&p.jobPath===0&&(state.runes??0)>=2)option='release';
  if(p.job==='paladin'&&p.jobPath===0)option=battle?.intent?.stance??'attack';
  if(p.job==='cleric'&&p.jobPath===1)option=p.hp<maxHp(p)*0.6?'mercy':'wrath';
  return { type: "fight", choice: "skill", skill, ...(option?{option}:{}) };
}
export function advanceTimeout(g: Game, now: number, rng: Rng) {
  if (g.phase === "finished" || isUntimedDuel(g)) return;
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
  if (now >= g.deadline && !isUntimedDuel(g)) {
    finish(g, now);
    g.revision++;
    return;
  }
  if (now >= g.turnEnds) {
    const turn = g.turn,
      round = g.round;
    for (
      let i = 0;
      i < 24 &&
      (g.phase as string) !== "finished" &&
      !isUntimedDuel(g) &&
      g.turn === turn &&
      g.round === round;
      i++
    )
      autoAction(g, now, rng);
    if (
      (g.phase as string) !== "finished" &&
      !isUntimedDuel(g) &&
      g.turn === turn &&
      g.round === round
    )
      nextTurn(g, now, rng);
    if ((g.phase as string) !== "finished") g.turnEnds = now + TURN_MS;
  } else if (g.battle && now >= g.battle.deadline) autoAction(g, now, rng);
}
