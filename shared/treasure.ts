import type { Item } from "./types.ts";
import {MAP} from "./map.ts";

type Contents = { coins?: number; item?: Item; damage?: number; slow?: number };
export const FULL_BAG_COINS = 40;
export const TREASURE_SPIN_MS = 3800;
export const TREASURE_TABLE: ReadonlyArray<{
  name: string;
  chance: number;
  grade: "rare" | "good" | "bad";
  contents: Contents;
}> = [
  { name: "สมบัตินักเสี่ยงโชค", chance: 10, grade: "rare", contents: { coins: 150, item: "dice" } },
  { name: "ยาฟื้นพลัง", chance: 16, grade: "good", contents: { item: "potion" } },
  { name: "ถุงเหรียญทอง", chance: 34, grade: "good", contents: { coins: 100 } },
  { name: "เศษเหรียญ", chance: 20, grade: "good", contents: { coins: 35 } },
  { name: "กับดักในหีบ", chance: 12, grade: "bad", contents: { damage: 25 } },
  { name: "ฝุ่นคำสาป", chance: 8, grade: "bad", contents: { slow: 2 } },
];
const MIST_TREASURE_TABLE = TREASURE_TABLE.map(entry=>({
  ...entry,
  contents:{...entry.contents,
    ...(entry.contents.coins ? {coins:entry.contents.coins===150?300:entry.contents.coins===100?180:65} : {}),
    ...(entry.contents.damage ? {damage:40} : {}),
    ...(entry.contents.slow ? {slow:3} : {}),
  },
}));
export const treasureTable = (node:number)=>MAP[node].district===2?MIST_TREASURE_TABLE:TREASURE_TABLE;
