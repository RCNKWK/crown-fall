import { maxHp } from "./player-stats.ts";
import type { Player, Relic } from "./types.ts";

export const RELIC_PRICE = 220;
export const RELICS = {
  vampiric: { name: "เครื่องรางโลหิต", description: "ฟื้น HP 5 เมื่อโจมตี ทลายการ์ด หรือใช้สกิล", icon: "heart" },
  guardian: { name: "ตราผู้พิทักษ์", description: "ลดดาเมจที่รับเพิ่ม 10% ทั้ง PvE และ PvP", icon: "shield" },
  wayfarer: { name: "แหวนพเนจร", description: "ลดค่าผ่านทางทุกเมือง 30% รวมการใช้บริการ", icon: "coin" },
} as const;
export const validRelic = (value: unknown): value is Relic =>
  typeof value === "string" && Object.hasOwn(RELICS, value);
export const townToll = (player: Player, level: number) =>
  Math.ceil(level * 45 * (player.relic === "wayfarer" ? 0.7 : 1));
export const relicWard = (player: Player) => player.relic === "guardian" ? 0.9 : 1;

export const ENCHANTMENT_PRICE = 180;
export const WEAPON_EFFECTS = {
  leech: {name:"ดาบดูดเลือด",description:"ฟื้น HP 25% ของดาเมจจริง สูงสุด 12 เมื่อรอดจากดาเมจโดยตรง",icon:"heart"},
  piercing: {name:"คมอาวุธเจาะเกราะ",description:"เจาะเกราะเพิ่ม 4 ทุกการโจมตี",icon:"sword"},
} as const;
export const ARMOR_EFFECTS = {
  thorns: {name:"เกราะสะท้อน",description:"สะท้อน 20% ของดาเมจโดยตรงที่เสียจริง สูงสุด 12 ต่อยก",icon:"shield"},
  warding: {name:"เกราะคุ้มกัน",description:"ลดดาเมจโดยตรงที่ได้รับเพิ่ม 10%",icon:"shield"},
} as const;
export const equipmentWard = (player: Player) => relicWard(player) * (player.armorEffect === "warding" ? 0.9 : 1);
export const leechHealing = (player: Player, dealt: number, hpAfter: number) =>
  player.weaponEffect === "leech" && hpAfter > 0
    ? Math.max(0, Math.min(12, Math.floor(dealt * 0.25), maxHp(player) - hpAfter)) : 0;
export const thornsDamage = (player: Player, received: number) =>
  player.armorEffect === "thorns" ? Math.min(12, Math.floor(received * 0.2)) : 0;
