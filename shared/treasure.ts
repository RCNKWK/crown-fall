import type { Item } from "./types.ts";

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
