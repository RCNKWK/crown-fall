import type { BattleIntent, Game, OpponentArt, Player, PveKind } from "./types.ts";

export const BOSS_MIN_LEVEL = 3;
export const canChallengeBoss = (player: Player) => player.level >= BOSS_MIN_LEVEL;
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
export const cityEncounter = (game: Game, node: number) =>
  game.cityBoss?.node === node ? "cityBoss" : "town";
export function pveOpponent(game: Game, kind: PveKind, node: number) {
  const wounded = game.wounded?.[node];
  if (wounded?.kind === kind) return { ...wounded, ...pveRewards[kind] };
  if (kind === "cityBoss")
    return { ...foes.cityBoss, hp: 110, maxHp: 110, attack: 24, defense: 7, ...pveRewards.cityBoss };
  const tier = kind === "town" ? (game.towns[node]?.level ?? 1) :
    Math.min(3, Math.ceil(game.round / 5));
  const foe = kind === "monster" ? monsters[tier - 1] : foes[kind];
  const hp = kind === "boss" ? 280 : 35 + tier * 15;
  return {
    ...foe,
    hp,
    maxHp: hp,
    attack: kind === "boss" ? 36 : 10 + tier * 5,
    defense: kind === "boss" ? 14 : 3,
    ...pveRewards[kind],
  };
}
export function monsterIntent(art: OpponentArt | undefined, exchange: number): BattleIntent | undefined {
  if (art === "slime" && exchange === 1) return { label: "สไลม์พองตัว เตรียมกระแทก", bonus: 8 };
  if (art === "wolf" && exchange === 0) return { label: "หมาป่าย่อตัว เตรียมพุ่งขย้ำ", bonus: 9 };
  if (art === "golem" && exchange === 1) return { label: "โกเลมยกหมัด เตรียมทุบพื้น", bonus: 12 };
  if (art === "dragon" && exchange === 1) return { label: "ราชามังกรสูดลม เตรียมพ่นไฟ", bonus: 12 };
}
export const duelReward = (defeated: Player) => Math.floor(defeated.coins * 0.15);
