import { MAX_PLAYER_LEVEL, type FateId, type Player } from "./types.ts";

export const FATE_IDS = ["vault", "caravan", "shrine"] as const;
export const FATE_VALUES = {
  vault: { salvage: 65, treasure: 170, xp: 1, hazard: 24, success: 0.5 },
  caravan: { wages: 50, xp: 1, potionPrice: 20 },
  shrine: { heal: 45, offering: 20, xp: 2 },
};
export const FATE_NAMES: Record<FateId, string> = {
  vault: "คลังจมน้ำ",
  caravan: "คาราวานติดหล่ม",
  shrine: "ศาลาเปลวแสง",
};
export function canRollFateRisk(id: FateId, player: Player) {
  if (id === "caravan") return player.coins >= FATE_VALUES.caravan.potionPrice && player.items.length < 4;
  if (id === "shrine") return player.hp > FATE_VALUES.shrine.offering && player.level < MAX_PLAYER_LEVEL;
  return true;
}
