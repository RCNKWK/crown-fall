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
};
export const isSkillSlot = (value: unknown): value is SkillSlot => value === 0 || value === 1;
export const skillRank = (p: Player, slot: SkillSlot) => p.skillRanks?.[slot] ?? 1;
export const skillPoints = (p: Player) => p.level + 1 - skillRank(p, 0) - skillRank(p, 1);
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
