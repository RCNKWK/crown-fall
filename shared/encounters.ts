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
export function encounterRewards(kind:PveKind,node:number) {
  const region=regionAt(node);
  return kind === "monster" ? {coins:region.coins,xp:region.xp} : pveRewards[kind];
}
export const cityEncounter = (game: Game, node: number) =>
  game.cityBoss?.node === node ? "cityBoss" : "town";
export function pveOpponent(game: Game, kind: PveKind, node: number) {
  const wounded = game.wounded?.[node];
  const reward=encounterRewards(kind,node);
  if (wounded?.kind === kind) return { ...wounded, ...reward };
  if (kind === "cityBoss")
    return { ...foes.cityBoss, hp: 110, maxHp: 110, attack: 24, defense: 7, ...pveRewards.cityBoss };
  const region=regionAt(node);
  const tier = kind === "town" ? (game.towns[node]?.level ?? 1) :
    Math.min(3, Math.ceil(game.round / 5)+(kind === "monster" ? region.tier : 0));
  const foe = kind === "monster" ? monsters[tier - 1] : foes[kind];
  const hp = kind === "boss" ? 280 : 35 + tier * 15;
  return {
    ...foe,
    name:kind === "monster" && region.tier===1 ? `${foe.name}คำสาป` : foe.name,
    hp,
    maxHp: hp,
    attack: kind === "boss" ? 36 : 10 + tier * 5 + (kind === "monster" ? region.attack : 0),
    defense: kind === "boss" ? 14 : 3 + (kind === "monster" ? region.defense : 0),
    ...reward,
  };
}
export function monsterIntent(art: OpponentArt | undefined, exchange: number, hp = 280, maxHp = 280): BattleIntent | undefined {
  if (art === "dragon" && hp / maxHp <= 0.35)
    return { label: "ราชามังกรคลุ้มคลั่ง · ไฟอสูรโจมตีหนักทุกยก", bonus: 18 };
  if (art === "dragon" && hp / maxHp <= 0.7 && exchange === 0)
    return { label: "ราชามังกรหุ้มเกล็ด · ใช้ทลายการ์ดเจาะแนวรับ", bonus: 0, stance: "guard" };
  if (art === "golem" && exchange === 0)
    return { label: "โกเลมตั้งกำแพงหิน · ใช้ทลายการ์ดเพื่อเจาะแนวรับ", bonus: 0, stance: "guard" };
  if (art === "guardian" && exchange === 1)
    return { label: "ผู้พิทักษ์ยกโล่ · ตั้งรับและเว้นการโจมตี", bonus: 0, stance: "guard" };
  if (art === "slime" && exchange === 1) return { label: "สไลม์พองตัว เตรียมกระแทก", bonus: 8 };
  if (art === "wolf" && exchange === 0) return { label: "หมาป่าย่อตัว เตรียมพุ่งขย้ำ", bonus: 9 };
  if (art === "golem" && exchange === 1) return { label: "โกเลมยกหมัด เตรียมทุบพื้น", bonus: 12 };
  if (art === "dragon" && exchange === 1) return { label: "ราชามังกรสูดลม เตรียมพ่นไฟ", bonus: 12 };
}
export const duelReward = (defeated: Player) => Math.floor(defeated.coins * 0.15);

export const bossPhase = (hp: number, maxHp: number) =>
  hp / maxHp <= 0.35 ? "คลุ้มคลั่ง" : hp / maxHp <= 0.7 ? "เกล็ดพิทักษ์" : "ราชันตื่นขึ้น";
