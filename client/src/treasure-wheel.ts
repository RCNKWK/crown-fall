import { TREASURE_TABLE } from "../../shared/treasure.ts";

const colors = ["#8a5827", "#2f705e", "#375a80", "#74633a", "#8d4940", "#694971"];
const glyphs = ["crown", "heart", "coin", "coin", "fang", "star"];
let position = 0;
export const treasureSectors = TREASURE_TABLE.map(({ chance }, index) => {
  const start = position;
  position += chance * 3.6;
  return { start, end: position, center: (start + position) / 2, color: colors[index], glyph: glyphs[index] };
});
export const treasureGradient = `conic-gradient(${treasureSectors.map(({ start, end, color }) =>
  `${color} ${start}deg ${end}deg`,
).join(",")})`;

export function treasureWheelAngle(index: number, progress: number) {
  const target = 3 * 360 + (360 - treasureSectors[index].center);
  const remaining = 1 - Math.min(1, Math.max(0, progress));
  return target * (1 - remaining ** 2.55);
}
