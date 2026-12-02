import type { BattleIntent, Game, OpponentArt, Player, PveKind } from "./types.ts";
import {regionAt} from "./regions.ts";

export const BOSS_MIN_LEVEL = 3;
export const pendingBattleFor = (game: Game, playerId: string) =>
  game.pendingBattles?.find(saved => saved.player === playerId || saved.battle.target === playerId);
export const canChallengeBoss = (player: Player) =>
  player.level >= BOSS_MIN_LEVEL && (player.sigils ?? 1) >= 1;
const monsters = [
  { name: "สไลม์ป่า", art: "slime" },
  { name: "หมาป่าหิน", art: "wolf" },
  { name: "โกเลมโบราณ", art: "golem" },
] as const;
const foes = {
  town: { name: "ผู้พิทักษ์เมือง", art: "guardian" },
  boss: { name: "ราชามังกร", art: "dragon" },
  cityBoss: { name: "โกเลมทมิฬ", art: "golem" },
} as const;
export const pveRewards = {
  monster: { coins: 65, xp: 2 },
  town: { coins: 80, xp: 2 },
  boss: { coins: 350, xp: 5 },
  cityBoss: { coins: 140, xp: 3 },
};
function monsterTier(game: Game, node: number) {
  const peakLevel = Math.max(1, ...game.players.map(player => player.level));
  const worldThreat = Math.max(1, Math.min(4, peakLevel - 1), Math.ceil(game.round / 5));
  const region = regionAt(node);
  const maximumTier = region === regionAt(0) ? 2 : 5;
  return Math.min(maximumTier, worldThreat + region.tier);
}
export function encounterRewards(kind: PveKind, node: number, game?: Game) {
  const wounded = game?.wounded?.[node];
  if (wounded?.kind === kind && wounded.reward) return { ...wounded.reward };
  const region = regionAt(node);
  const tier = game ? monsterTier(game, node) : 1;
  return kind === "monster" ? { coins: region.coins + (tier - 1) * 12, xp: region.xp } : { ...pveRewards[kind] };
}
export const cityEncounter = (game: Game, node: number) =>
  game.cityBoss?.node === node ? "cityBoss" : "town";
export function pveOpponent(game: Game, kind: PveKind, node: number) {
  const wounded = game.wounded?.[node];
  const reward=encounterRewards(kind,node,game);
  if (wounded?.kind === kind) return { ...wounded, ...reward };
  if (kind === "cityBoss")
    return { ...foes.cityBoss, hp: 150, maxHp: 150, attack: 27, defense: 9, ...reward };
  const region=regionAt(node);
  const tier = kind === "town" ? (game.towns[node]?.level ?? 1) : monsterTier(game, node);
  const foe = kind === "monster" ? monsters[Math.min(2, tier - 1)] : foes[kind];
  const hp = kind === "boss" ? 400 : kind === "monster" ? [50, 90, 130, 165, 200][tier - 1] : 35 + tier * 15;
  const name = kind === "monster" && region.tier === 1 ? `${foe.name}คำสาป` : foe.name;
  return {
    ...foe,
    name: kind === "monster" && tier >= 4 ? `${name} · ${tier === 4 ? "ชั้นยอด" : "จอมศึก"}` : name,
    hp,
    maxHp: hp,
    attack: kind === "boss" ? 40 : kind === "monster" ? [15, 23, 29, 34, 38][tier - 1] + region.attack : 10 + tier * 5,
    defense: kind === "boss" ? 16 : kind === "monster" ? [3, 5, 7, 9, 11][tier - 1] + region.defense : 3,
    ...reward,
  };
}
export function monsterIntent(art: OpponentArt | undefined, exchange: number, hp = 400, maxHp = 400): BattleIntent | undefined {
  const enraged = hp / maxHp <= 0.35;
  if (art === "dragon" && enraged && exchange === 2)
    return { label: "ราชามังกรเตรียมทลายการ์ด · โจมตีสวน อย่าตั้งรับ", bonus: 20, stance: "break" };
  if (art === "dragon" && exchange === 1)
    return { label: "ราชามังกรเตรียมพ่นไฟ · ตั้งรับป้องกันแผลเผาไหม้", bonus: enraged ? 20 : 12, effect: "burn" };
  if (art === "dragon" && enraged)
    return { label: "ราชามังกรคลุ้มคลั่ง · ไฟอสูรโจมตีหนักทุกยก", bonus: 20 };
  if (art === "dragon" && hp / maxHp <= 0.7 && exchange === 0)
    return { label: "ราชามังกรหุ้มเกล็ดชำระพิษ · ใช้ทลายการ์ดเจาะแนวรับ", bonus: 0, stance: "guard", effect: "cleanse" };
  if (art === "golem" && exchange === 0)
    return { label: "โกเลมตั้งกำแพงหิน · ใช้ทลายการ์ดเพื่อเจาะแนวรับ", bonus: 0, stance: "guard" };
  if (art === "guardian" && exchange === 1)
    return { label: "ผู้พิทักษ์ยกโล่ · ตั้งรับและเว้นการโจมตี", bonus: 0, stance: "guard" };
  if (art === "slime" && exchange === 1) return { label: "สไลม์พองตัว เตรียมกระแทก", bonus: 8 };
  if (art === "wolf" && exchange === 0) return { label: "หมาป่าย่อตัว เตรียมพุ่งขย้ำ", bonus: 9 };
  if (art === "golem" && exchange === 1) return { label: "โกเลมยกหมัด เตรียมทุบพื้น", bonus: 12 };
}
export const duelReward = (defeated: Player) => Math.floor(defeated.coins * 0.15);

export const bossPhase = (hp: number, maxHp: number) =>
  hp / maxHp <= 0.35 ? "คลุ้มคลั่ง" : hp / maxHp <= 0.7 ? "เกล็ดพิทักษ์" : "ราชันตื่นขึ้น";
