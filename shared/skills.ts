import type { Job, Player, SkillSlot } from "./types.ts";
interface SkillRank {
  description?: string;
  power: number;
  pierce?: number;
  heal?: number;
  ward?: number;
  guardBreak?: number;
}
interface Skill {
  name: string;
  unlock: number;
  ranks: [
    SkillRank,
    SkillRank,
    SkillRank
  ];
}
export const SKILL_TREE: Record<Job, [
  Skill,
  Skill
]> = {
  knight: [
    { name: "พิพากษาสวนกลับ", unlock: 1, ranks: [
        { power: 1.2, description: "ใช้พลังโล่ทั้งหมด เพิ่มดาเมจ 13 ต่อขั้น · ป้องกันสะสมได้ 3 ขั้น" },
        { power: 1.28, description: "ใช้พลังโล่ทั้งหมด เพิ่มดาเมจ 16 ต่อขั้น · ป้องกันสะสมได้ 3 ขั้น" },
        { power: 1.36, description: "ใช้พลังโล่ทั้งหมด เพิ่มดาเมจ 19 ต่อขั้น · ป้องกันสะสมได้ 3 ขั้น" },
      ] },
    { name: "ป้อมโล่สะท้อน", unlock: 3, ranks: [
        { power: 0.65, description: "ยกนี้ลดดาเมจ 25% และสะท้อน 45% ของดาเมจที่รับ" },
        { power: 0.73, description: "ยกนี้ลดดาเมจ 25% และสะท้อน 55% ของดาเมจที่รับ" },
        { power: 0.81, description: "ยกนี้ลดดาเมจ 25% และสะท้อน 65% ของดาเมจที่รับ" },
      ] },
  ],
  mage: [
    { name: "อัคนีประทับ", unlock: 1, ranks: [
        { power: 1.1, description: "ติดไฟ 2 ยก ยกละ 6 · ตามด้วยน้ำแข็งเพื่อระเบิดไอน้ำ" },
        { power: 1.18, description: "ติดไฟ 2 ยก ยกละ 8 · ตามด้วยน้ำแข็งเพื่อระเบิดไอน้ำ" },
        { power: 1.26, description: "ติดไฟ 2 ยก ยกละ 10 · ตามด้วยน้ำแข็งเพื่อระเบิดไอน้ำ" },
      ] },
    { name: "เหมันต์ระเบิด", unlock: 3, ranks: [
        { power: 1.2, description: "ลดพลังศัตรู 30% ยกถัดไป · ถ้าติดไฟ ใช้ไฟเพิ่มดาเมจอีก 5 + พลังไฟสองเท่า" },
        { power: 1.28, description: "ลดพลังศัตรู 30% ยกถัดไป · ถ้าติดไฟ ใช้ไฟเพิ่มดาเมจอีก 10 + พลังไฟสองเท่า" },
        { power: 1.36, description: "ลดพลังศัตรู 30% ยกถัดไป · ถ้าติดไฟ ใช้ไฟเพิ่มดาเมจอีก 15 + พลังไฟสองเท่า" },
      ] },
  ],
  ranger: [
    { name: "บ่วงพราน", unlock: 1, ranks: [
        { power: 0.75, description: "วางกับดักทำดาเมจ 12 และลดพลัง 25% เมื่อศัตรูโจมตี · ป้องกันเพื่อปลดได้" },
        { power: 0.83, description: "วางกับดักทำดาเมจ 16 และลดพลัง 25% เมื่อศัตรูโจมตี · ป้องกันเพื่อปลดได้" },
        { power: 0.91, description: "วางกับดักทำดาเมจ 20 และลดพลัง 25% เมื่อศัตรูโจมตี · ป้องกันเพื่อปลดได้" },
      ] },
    { name: "ซุ่มยิงปิดทาง", unlock: 3, ranks: [
        { power: 1.15, description: "ถ้าศัตรูติดบ่วง เพิ่มดาเมจ 24 แล้วใช้บ่วง · ถ้าไม่มี วางบ่วงใหม่" },
        { power: 1.23, description: "ถ้าศัตรูติดบ่วง เพิ่มดาเมจ 30 แล้วใช้บ่วง · ถ้าไม่มี วางบ่วงใหม่" },
        { power: 1.31, description: "ถ้าศัตรูติดบ่วง เพิ่มดาเมจ 36 แล้วใช้บ่วง · ถ้าไม่มี วางบ่วงใหม่" },
      ] },
  ],
  berserker: [
    { name: "เลือดปลุกคลั่ง", unlock: 1, ranks: [
        { power: 1.35, description: "จ่าย HP สูงสุด 8% แบบไม่ถึงตาย เพิ่มดาเมจตาม HP ที่จ่าย + 3 และเพิ่มความเดือด 1" },
        { power: 1.43, description: "จ่าย HP สูงสุด 8% แบบไม่ถึงตาย เพิ่มดาเมจตาม HP ที่จ่าย + 6 และเพิ่มความเดือด 1" },
        { power: 1.51, description: "จ่าย HP สูงสุด 8% แบบไม่ถึงตาย เพิ่มดาเมจตาม HP ที่จ่าย + 9 และเพิ่มความเดือด 1" },
      ] },
    { name: "ระบายโทสะ", unlock: 3, ranks: [
        { power: 1.05, description: "ใช้ความเดือดทั้งหมด ฟื้น 9 HP และเพิ่มดาเมจ 3 ต่อขั้น" },
        { power: 1.13, description: "ใช้ความเดือดทั้งหมด ฟื้น 11 HP และเพิ่มดาเมจ 3 ต่อขั้น" },
        { power: 1.21, description: "ใช้ความเดือดทั้งหมด ฟื้น 13 HP และเพิ่มดาเมจ 3 ต่อขั้น" },
      ] },
  ],
  paladin: [
    { name: "คำสัตย์ผู้พิทักษ์", unlock: 1, ranks: [
        { power: 0.8, description: "ลดดาเมจยกนี้ 25% · ป้องกันการโจมตีใน 2 ยกถัดไป รับพลังพิพากษา 2 ขั้น" },
        { power: 0.88, description: "ลดดาเมจยกนี้ 25% · ป้องกันการโจมตีใน 2 ยกถัดไป รับพลังพิพากษา 2 ขั้น" },
        { power: 0.96, description: "ลดดาเมจยกนี้ 25% · ป้องกันการโจมตีใน 2 ยกถัดไป รับพลังพิพากษา 2 ขั้น" },
      ] },
    { name: "พิพากษาคำสัตย์", unlock: 3, ranks: [
        { power: 1.2, description: "ใช้พลังพิพากษาทั้งหมด เพิ่มดาเมจ 12 และฟื้น HP 6 ต่อขั้น" },
        { power: 1.28, description: "ใช้พลังพิพากษาทั้งหมด เพิ่มดาเมจ 15 และฟื้น HP 6 ต่อขั้น" },
        { power: 1.36, description: "ใช้พลังพิพากษาทั้งหมด เพิ่มดาเมจ 18 และฟื้น HP 6 ต่อขั้น" },
      ] },
  ],
  assassin: [
    { name: "กริชอาบพิษ", unlock: 1, ranks: [
        { power: 1.05, description: "เพิ่มพิษ 1 ชั้น สูงสุด 3 · ชั้นละ 4 ดาเมจต่อยก อายุ 3 ยก" },
        { power: 1.13, description: "เพิ่มพิษ 1 ชั้น สูงสุด 3 · ชั้นละ 5 ดาเมจต่อยก อายุ 3 ยก" },
        { power: 1.21, description: "เพิ่มพิษ 1 ชั้น สูงสุด 3 · ชั้นละ 6 ดาเมจต่อยก อายุ 3 ยก" },
      ] },
    { name: "ปิดบัญชีเงา", unlock: 3, ranks: [
        { power: 1.25, description: "ใช้พิษทั้งหมด เพิ่มดาเมจ 18 ต่อชั้น" },
        { power: 1.33, description: "ใช้พิษทั้งหมด เพิ่มดาเมจ 22 ต่อชั้น" },
        { power: 1.41, description: "ใช้พิษทั้งหมด เพิ่มดาเมจ 26 ต่อชั้น" },
      ] },
  ],
  monk: [
    { name: "เปิดกระบวนท่า", unlock: 1, ranks: [
        { power: 0.95, description: "เพิ่มคอมโบ 1 ขั้นและลดดาเมจยกนี้ 25% · สลับโจมตี/ป้องกันสะสมได้ 4 ขั้น" },
        { power: 1.03, description: "เพิ่มคอมโบ 1 ขั้นและลดดาเมจยกนี้ 25% · สลับโจมตี/ป้องกันสะสมได้ 4 ขั้น" },
        { power: 1.11, description: "เพิ่มคอมโบ 1 ขั้นและลดดาเมจยกนี้ 25% · สลับโจมตี/ป้องกันสะสมได้ 4 ขั้น" },
      ] },
    { name: "หมัดร้อยกระบวน", unlock: 3, ranks: [
        { power: 1.15, description: "ใช้คอมโบทั้งหมด เพิ่มดาเมจ 11 ต่อขั้น" },
        { power: 1.23, description: "ใช้คอมโบทั้งหมด เพิ่มดาเมจ 14 ต่อขั้น" },
        { power: 1.31, description: "ใช้คอมโบทั้งหมด เพิ่มดาเมจ 17 ต่อขั้น" },
      ] },
  ],
  cleric: [
    { name: "บทสวดชำระ", unlock: 1, ranks: [
        { power: 0.6, description: "ล้างไฟ พิษ บ่วง ความเย็นและคำสาป · ฟื้น 16 HP + ศรัทธาขั้นละ 8" },
        { power: 0.68, description: "ล้างไฟ พิษ บ่วง ความเย็นและคำสาป · ฟื้น 20 HP + ศรัทธาขั้นละ 8" },
        { power: 0.76, description: "ล้างไฟ พิษ บ่วง ความเย็นและคำสาป · ฟื้น 24 HP + ศรัทธาขั้นละ 8" },
      ] },
    { name: "พรคืนชีพ", unlock: 3, ranks: [
        { power: 0.75, description: "รับพรช่วยรอดตาย 1 ครั้งด้วย HP 20% · ใช้ได้ครั้งเดียวต่อการต่อสู้" },
        { power: 0.83, description: "รับพรช่วยรอดตาย 1 ครั้งด้วย HP 20% · ใช้ได้ครั้งเดียวต่อการต่อสู้" },
        { power: 0.91, description: "รับพรช่วยรอดตาย 1 ครั้งด้วย HP 20% · ใช้ได้ครั้งเดียวต่อการต่อสู้" },
      ] },
  ],
  druid: [
    { name: "จำแลงหมี", unlock: 1, ranks: [
        { power: 1.0, description: "เปลี่ยนเป็นร่างหมี ลดดาเมจที่รับ 30% จนกว่าจะเปลี่ยนร่างหรือจบการต่อสู้" },
        { power: 1.08, description: "เปลี่ยนเป็นร่างหมี ลดดาเมจที่รับ 30% จนกว่าจะเปลี่ยนร่างหรือจบการต่อสู้" },
        { power: 1.16, description: "เปลี่ยนเป็นร่างหมี ลดดาเมจที่รับ 30% จนกว่าจะเปลี่ยนร่างหรือจบการต่อสู้" },
      ] },
    { name: "จำแลงหมาป่า", unlock: 3, ranks: [
        { power: 1.05, description: "เปลี่ยนเป็นร่างหมาป่า ตีแรงขึ้น 30% และดูดเลือด 20% จนกว่าจะเปลี่ยนร่าง" },
        { power: 1.13, description: "เปลี่ยนเป็นร่างหมาป่า ตีแรงขึ้น 30% และดูดเลือด 20% จนกว่าจะเปลี่ยนร่าง" },
        { power: 1.21, description: "เปลี่ยนเป็นร่างหมาป่า ตีแรงขึ้น 30% และดูดเลือด 20% จนกว่าจะเปลี่ยนร่าง" },
      ] },
  ],
  gunslinger: [
    { name: "ยิงประคองศูนย์", unlock: 1, ranks: [
        { power: 1.05, description: "ใช้กระสุน 1 นัดและเล็งให้นัดถัดไป เพิ่มดาเมจเล็ง 15 · ป้องกันรีโหลดเต็ม" },
        { power: 1.13, description: "ใช้กระสุน 1 นัดและเล็งให้นัดถัดไป เพิ่มดาเมจเล็ง 18 · ป้องกันรีโหลดเต็ม" },
        { power: 1.21, description: "ใช้กระสุน 1 นัดและเล็งให้นัดถัดไป เพิ่มดาเมจเล็ง 21 · ป้องกันรีโหลดเต็ม" },
      ] },
    { name: "ดับเบิลช็อต", unlock: 3, ranks: [
        { power: 1.25, description: "ใช้กระสุน 2 นัด เพิ่มดาเมจ 15 และใช้พลังเล็งที่สะสม" },
        { power: 1.33, description: "ใช้กระสุน 2 นัด เพิ่มดาเมจ 20 และใช้พลังเล็งที่สะสม" },
        { power: 1.41, description: "ใช้กระสุน 2 นัด เพิ่มดาเมจ 25 และใช้พลังเล็งที่สะสม" },
      ] },
  ],
  warlock: [
    { name: "สังเวยประทับตรา", unlock: 1, ranks: [
        { power: 1.15, description: "จ่าย HP 8 แบบไม่ถึงตาย เพิ่มคำสาป 1 ตรา สูงสุด 3" },
        { power: 1.23, description: "จ่าย HP 10 แบบไม่ถึงตาย เพิ่มคำสาป 1 ตรา สูงสุด 3" },
        { power: 1.31, description: "จ่าย HP 12 แบบไม่ถึงตาย เพิ่มคำสาป 1 ตรา สูงสุด 3" },
      ] },
    { name: "เก็บเกี่ยววิญญาณ", unlock: 3, ranks: [
        { power: 1.1, description: "ใช้คำสาปทั้งหมด เพิ่มดาเมจ 16 และดูดเลือดตามจำนวนตรา" },
        { power: 1.18, description: "ใช้คำสาปทั้งหมด เพิ่มดาเมจ 20 และดูดเลือดตามจำนวนตรา" },
        { power: 1.26, description: "ใช้คำสาปทั้งหมด เพิ่มดาเมจ 24 และดูดเลือดตามจำนวนตรา" },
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
    stats.description,
    `โจมตี ×${stats.power}`,
    stats.pierce && `เจาะเกราะ ${stats.pierce}`,
    stats.heal && `ฟื้น HP ${stats.heal}`,
    stats.ward && `ลดดาเมจที่รับ ${Math.round(stats.ward * 100)}%`,
    stats.guardBreak && `เพิ่มดาเมจใส่ผู้ตั้งรับ ${Math.round(stats.guardBreak * 100)} จุดเปอร์เซ็นต์`,
  ].filter(Boolean).join(" · ");
}
