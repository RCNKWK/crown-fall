import type { FateChoice, FateId, Player } from "./types.ts";

export const FATE_IDS = ["vault", "caravan", "shrine"] as const;
export const FATE_VALUES = {
  vault: { salvage: 65, treasure: 170, xp: 1, hazard: 24, success: 0.5 },
  caravan: { wages: 50, xp: 1, potionPrice: 20 },
  shrine: { heal: 45, offering: 20, xp: 2 },
};
const { vault, caravan, shrine } = FATE_VALUES;
export const FATE: Record<FateId, {
  name: string;
  scene: string;
  safe: { title: string; detail: string };
  bold: { title: string; detail: string };
}> = {
  vault: {
    name: "คลังจมน้ำ",
    scene: "มีเสบียงอยู่ริมฝั่ง แต่หีบที่หนักที่สุดจมอยู่ใต้น้ำ",
    safe: { title: "เก็บเสบียงริมฝั่ง", detail: `รับ ${vault.salvage} เหรียญทันที` },
    bold: { title: "ดำน้ำค้นหีบ", detail: `50% ได้ ${vault.treasure} เหรียญและ ${vault.xp} XP · อีก 50% เสียได้ถึง ${vault.hazard} HP` },
  },
  caravan: {
    name: "คาราวานติดหล่ม",
    scene: "พ่อค้าจ้างให้ช่วยเข็นเกวียน หรือจะใช้โอกาสนี้ซื้อยาราคาพิเศษ",
    safe: { title: "ช่วยเข็นเกวียน", detail: `รับ ${caravan.wages} เหรียญและ ${caravan.xp} XP` },
    bold: { title: "ซื้อยาจากคาราวาน", detail: `จ่าย ${caravan.potionPrice} เหรียญเพื่อรับยาฟื้น HP 50 หนึ่งขวด` },
  },
  shrine: {
    name: "ศาลาเปลวแสง",
    scene: "แท่นศิลาฟื้นพลังได้ หรือจะสละพลังชีวิตเพื่ออ่านจารึก",
    safe: { title: "พักฟื้นที่ศาลา", detail: `ฟื้น HP ได้ถึง ${shrine.heal}` },
    bold: { title: "อ่านจารึกไฟ", detail: `สละ ${shrine.offering} HP เพื่อรับ ${shrine.xp} XP` },
  },
};
export function canChooseFate(id: FateId, choice: FateChoice, player: Player) {
  if (choice === "safe") return true;
  if (choice !== "bold") return false;
  if (id === "caravan") return player.coins >= caravan.potionPrice && player.items.length < 4;
  if (id === "shrine") return player.hp > shrine.offering && player.level < 5;
  return true;
}
