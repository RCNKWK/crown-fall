export type NodeKind =
  | "castle"
  | "town"
  | "shop"
  | "heal"
  | "treasure"
  | "event"
  | "boss"
  | "forest";
export const DISTRICTS = [
  "ป่าสนมรกต",
  "อ่าวอำพัน",
  "ทุ่งหมอกม่วง",
  "ที่ราบจันทรา",
] as const;
export const TOWN_LANDMARKS: Partial<Record<number, string>> = {
  1: "โรงไม้ยอดสน",
  5: "ประภาคารสายลม",
  9: "ศาลาจันทร์เสี้ยว",
  13: "ตลาดโดมทอง",
  17: "หอระฆังกลางหมอก",
  21: "กังหันบุปผา",
  25: "โรงตีเหล็กเงิน",
  29: "หอดูดาว",
};
export const BOSS_TILE_ID = 35;
export interface MapNode {
  id: number;
  x: number;
  z: number;
  district: number;
  kind: NodeKind;
  name: string;
  links: number[];
}
const kinds: Record<number, NodeKind> = {
  0: "castle",
  1: "town",
  4: "shop",
  5: "town",
  8: "heal",
  9: "town",
  12: "shop",
  13: "town",
  16: "treasure",
  17: "town",
  20: "heal",
  21: "town",
  24: "shop",
  25: "town",
  28: "treasure",
  29: "town",
  31: "event",
  32: "event",
  33: "treasure",
  34: "event",
  [BOSS_TILE_ID]: "boss",
};
const names: Record<number, string> = {
  0: "ปราสาทอรุณ",
  1: "เมืองต้นสน",
  5: "ท่าเรือสายลม",
  9: "หมู่บ้านจันทร์",
  13: "เมืองอำพัน",
  17: "เมืองสายหมอก",
  21: "เมืองดอกไม้",
  25: "เมืองเงิน",
  29: "เมืองแสงดาว",
  [BOSS_TILE_ID]: "ลานราชามังกร",
};
const defaults: Record<NodeKind, string> = {
  castle: "ปราสาท",
  town: "เมือง",
  shop: "ร้านพเนจร",
  heal: "ศาลาแห่งชีวิต",
  treasure: "หีบสมบัติ",
  event: "โชคชะตา",
  boss: "ลานราชามังกร",
  forest: "ป่ามอนสเตอร์",
};
const positions = [
  [2.6, -10.3], [4.9, -11.6], [7.7, -11.15], [10.6, -10.5],
  [13.2, -8.9], [14.3, -6.65], [13.8, -4.25], [11.9, -2.55],
  [11.7, 2.35], [14, 3.85], [14.4, 6.38], [13, 8.65],
  [10.3, 10.5], [7.6, 11.15], [5, 10.85], [2.5, 9.75],
  [-2.9, 10.9], [-5.3, 11.6], [-8.1, 11.15], [-11.25, 10.4],
  [-13.5, 8.5], [-14.4, 6.22], [-13.8, 3.8], [-11.7, 2.35],
  [-11.8, -2.6], [-14.1, -4.4], [-14.6, -7], [-12.6, -9.1],
  [-10.6, -11.1], [-7.8, -11.7], [-5.1, -11.2], [-2.55, -10],
  [4.8, -4.15], [4.9, 3.95], [-4.95, -4.05], [-4.8, 4],
];
export const MAP: MapNode[] = positions.map(([x, z], id) => {
  const kind = kinds[id] ?? "forest";
  return {
    id,
    x,
    z,
    district: id < 32 ? Math.floor(id / 8) : [0, 1, 3, 2][id - 32],
    kind,
    name: names[id] ?? defaults[kind],
    links: [],
  };
});
const link = (a: number, b: number) => {
  MAP[a].links.push(b);
  MAP[b].links.push(a);
};
for (let i = 0; i < 32; i++) link(i, (i + 1) % 32);
for (const [a, b] of [
  [2, 32],
  [10, 33],
  [18, 35],
  [26, 34],
  [32, 33],
  [32, 34],
  [33, 35],
  [34, 35],
])
  link(a, b);
function routesFrom(start: number, steps: number) {
  const ends = new Map<number, number[][]>();
  const path = [start];
  function walk(at: number, left: number) {
    if (!left) {
      const routes=ends.get(at) ?? [];
      routes.push(path.slice(1));
      ends.set(at,routes);
      return;
    }
    for (const next of MAP[at].links) {
      if (path.includes(next)) continue;
      path.push(next);
      walk(next, left - 1);
      path.pop();
    }
  }
  if (Number.isInteger(steps) && steps > 0 && steps <= 6 && MAP[start])
    walk(start, steps);
  return ends;
}
export function destinations(start: number, steps: number): number[] {
  return [...routesFrom(start, steps).keys()].sort((a, b) => a - b);
}
export function routeTo(start: number, end: number, steps: number) {
  return routeOptions(start,end,steps)[0];
}
export function routeOptions(start:number,end:number,steps:number):number[][] {
  return routesFrom(start,steps).get(end) ?? [];
}
