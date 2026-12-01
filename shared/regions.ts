import { DISTRICTS, MAP } from "./map.ts";
import type { Player } from "./types.ts";
export const REGIONS = [
  { name: DISTRICTS[0], color: "#8cc89d", role: "ฟาร์มต้นเกม · หาเครื่องราง", detail: "ชนะมอนสเตอร์ป่า 3 ครั้ง รับตราผู้พิทักษ์ · มีเครื่องรางแล้วรับ 80 เหรียญแทน", tier: 0, attack: 0, defense: 0, coins: 65, xp: 2 },
  { name: DISTRICTS[1], color: "#edc17c", role: "ค้าขาย · เรือข้ามเกาะ", detail: "ตลาดท่าเรือช่อง 14 ขายไอเทมราคาพิเศษ · เรือไปช่อง 6 หรือ 26", tier: 0, attack: 1, defense: 0, coins: 80, xp: 2 },
  { name: DISTRICTS[2], color: "#c4aedf", role: "สมบัติเสี่ยงสูง · ศัตรูคำสาป", detail: "เงินในหีบมากขึ้น แต่กับดักแรง 40 HP · ถูกมอนสเตอร์ตีจะช้าลง 1 ก้าว", tier: 1, attack: 3, defense: 1, coins: 100, xp: 3 },
  { name: DISTRICTS[3], color: "#9fe3e7", role: "อุปกรณ์ท้ายเกม · เตรียมปราบมังกร", detail: "โรงตีเหล็กช่อง 26 อัปอาวุธและเกราะ · หอดูดาวช่อง 30 มองเหตุการณ์ล่วงหน้า", tier: 2, attack: 5, defense: 3, coins: 120, xp: 4 },
] as const;
export const regionAt = (node: number) => REGIONS[MAP[node].district];
export function woodlandReward(player: Player, node: number) {
  if (MAP[node].district !== 0)
    return;
  player.woodlandWins = (player.woodlandWins ?? 0) + 1;
  if (player.woodlandWins !== 3)
    return;
  if (player.relic) {
    player.coins += 80;
    return "พิทักษ์ป่าสน · มีเครื่องรางแล้ว รับ 80 เหรียญ";
  }
  player.relic = "guardian";
  return "พิทักษ์ป่าสน · ได้ตราผู้พิทักษ์ ลดดาเมจ 10%";
}
export const isInnerRoad = (from: number, to: number) => from >= 32 || to >= 32;
export const INNER_ROAD_DAMAGE = 12;
export function routeAmbush(start: number, path: number[]) {
  return path.some((node, index) => isInnerRoad(index === 0 ? start : path[index - 1], node));
}
