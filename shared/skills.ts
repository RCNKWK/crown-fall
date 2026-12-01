import type { Job, Player, SkillSlot } from "./types.ts";

interface SkillRank {
  power: number;
  pierce?: number;
  heal?: number;
  ward?: number;
  guardBreak?: number;
}
interface Skill {
  name: string;
  unlock: number;
  ranks: [SkillRank, SkillRank, SkillRank];
}
export const SKILL_TREE: Record<Job, [Skill, Skill]> = {
  knight: [
    { name: "ดาบพิพากษา", unlock: 1, ranks: [
      { power: 1.45, pierce: 1 }, { power: 1.6, pierce: 2 }, { power: 1.75, pierce: 3 },
    ] },
    { name: "โล่สวนกลับ", unlock: 3, ranks: [
      { power: 1.3, ward: 0.35 }, { power: 1.45, ward: 0.45 }, { power: 1.6, ward: 0.55 },
    ] },
  ],
  mage: [
    { name: "ดาวตก", unlock: 1, ranks: [
      { power: 1.5, heal: 10 }, { power: 1.65, heal: 14 }, { power: 1.8, heal: 18 },
    ] },
    { name: "พายุอาคม", unlock: 3, ranks: [
      { power: 1.9 }, { power: 2.1 }, { power: 2.3 },
    ] },
  ],
  ranger: [
    { name: "ศรลมกรด", unlock: 1, ranks: [
      { power: 1.45, guardBreak: 0.2 }, { power: 1.6, guardBreak: 0.3 }, { power: 1.75, guardBreak: 0.4 },
    ] },
    { name: "ฝนลูกศร", unlock: 3, ranks: [
      { power: 1.7, pierce: 3 }, { power: 1.85, pierce: 5 }, { power: 2, pierce: 7 },
    ] },
  ],
  berserker: [
    { name: "ขวานเดือด", unlock: 1, ranks: [
      { power: 1.54 }, { power: 1.69 }, { power: 1.84 },
    ] },
    { name: "พายุขวาน", unlock: 3, ranks: [
      { power: 1.77, guardBreak: 0.22 }, { power: 1.91, guardBreak: 0.3 }, { power: 2.05, guardBreak: 0.38 },
    ] },
  ],
  paladin: [
    { name: "โล่รุ่งอรุณ", unlock: 1, ranks: [
      { power: 1.16, ward: 0.45 }, { power: 1.29, ward: 0.53 }, { power: 1.42, ward: 0.61 },
    ] },
    { name: "คำสัตย์แห่งแสง", unlock: 3, ranks: [
      { power: 1.36, ward: 0.35, heal: 13 }, { power: 1.48, ward: 0.42, heal: 17 }, { power: 1.6, ward: 0.49, heal: 21 },
    ] },
  ],
  assassin: [
    { name: "กริชเงา", unlock: 1, ranks: [
      { power: 1.33, pierce: 4 }, { power: 1.47, pierce: 6 }, { power: 1.61, pierce: 8 },
    ] },
    { name: "คมมีดไร้เสียง", unlock: 3, ranks: [
      { power: 1.71, pierce: 4, ward: 0.15 }, { power: 1.87, pierce: 5, ward: 0.19 }, { power: 2.03, pierce: 6, ward: 0.23 },
    ] },
  ],
  monk: [
    { name: "ฝ่ามือตั้งหลัก", unlock: 1, ranks: [
      { power: 1.31, ward: 0.29 }, { power: 1.44, ward: 0.35 }, { power: 1.57, ward: 0.41 },
    ] },
    { name: "หมัดสะท้านโล่", unlock: 3, ranks: [
      { power: 1.57, guardBreak: 0.4, ward: 0.13 }, { power: 1.71, guardBreak: 0.5, ward: 0.18 }, { power: 1.85, guardBreak: 0.6, ward: 0.23 },
    ] },
  ],
  cleric: [
    { name: "พรเยียวยา", unlock: 1, ranks: [
      { power: 1.12, heal: 21 }, { power: 1.23, heal: 28 }, { power: 1.34, heal: 35 },
    ] },
    { name: "แสงชำระ", unlock: 3, ranks: [
      { power: 1.5, heal: 20, pierce: 2 }, { power: 1.63, heal: 27, pierce: 3 }, { power: 1.76, heal: 34, pierce: 4 },
    ] },
  ],
  druid: [
    { name: "หนามพันเกราะ", unlock: 1, ranks: [
      { power: 1.29, pierce: 2, ward: 0.2 }, { power: 1.42, pierce: 3, ward: 0.25 }, { power: 1.55, pierce: 4, ward: 0.3 },
    ] },
    { name: "วงแหวนพงไพร", unlock: 3, ranks: [
      { power: 1.42, heal: 16, ward: 0.25 }, { power: 1.57, heal: 21, ward: 0.31 }, { power: 1.72, heal: 26, ward: 0.37 },
    ] },
  ],
  gunslinger: [
    { name: "กระสุนหัวทอง", unlock: 1, ranks: [
      { power: 1.32, pierce: 6 }, { power: 1.46, pierce: 8 }, { power: 1.6, pierce: 10 },
    ] },
    { name: "นัดผ่าเกราะ", unlock: 3, ranks: [
      { power: 1.58, pierce: 9 }, { power: 1.75, pierce: 12 }, { power: 1.92, pierce: 15 },
    ] },
  ],
  warlock: [
    { name: "ตราดูดพลัง", unlock: 1, ranks: [
      { power: 1.3, heal: 14, pierce: 1 }, { power: 1.44, heal: 18, pierce: 2 }, { power: 1.58, heal: 22, pierce: 3 },
    ] },
    { name: "คำสาปสุริยคราส", unlock: 3, ranks: [
      { power: 1.68, pierce: 3, heal: 8 }, { power: 1.83, pierce: 4, heal: 11 }, { power: 1.98, pierce: 5, heal: 14 },
    ] },
  ],
};
export const isSkillSlot = (value: unknown): value is SkillSlot => value === 0 || value === 1;
export const skillRank = (p: Player, slot: SkillSlot) => p.skillRanks?.[slot] ?? 1;
export const skillPoints = (p: Player) => p.level + 1 + (p.bonusSkillPoints ?? 0) - skillRank(p, 0) - skillRank(p, 1);
export const canUpgradeSkill = (p: Player, slot: SkillSlot) => {
  const rank = skillRank(p, slot);
  return rank < 3 && skillPoints(p) > 0 && p.level >= SKILL_TREE[p.job][slot].unlock + rank;
};
export const skillStats = (p: Player, slot: SkillSlot) => SKILL_TREE[p.job][slot].ranks[skillRank(p, slot) - 1];
export function describeSkill(stats: SkillRank) {
  return [
    `โจมตี ×${stats.power}`,
    stats.pierce && `เจาะเกราะ ${stats.pierce}`,
    stats.heal && `ฟื้น HP ${stats.heal}`,
    stats.ward && `ลดดาเมจที่รับ ${Math.round(stats.ward * 100)}%`,
    stats.guardBreak && `เพิ่มดาเมจใส่ผู้ตั้งรับ ${Math.round(stats.guardBreak * 100)} จุดเปอร์เซ็นต์`,
  ].filter(Boolean).join(" · ");
}
