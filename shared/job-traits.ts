import type { Job, Player } from "./types.ts";

interface JobTrait {
  name: string;
  description: string;
  preparePower?: number;
  guardHeal?: number;
  skillHeal?: number;
  skillPower?: number;
  firstPierce?: number;
  missingPower?: number;
  offering?: number;
}
export const JOB_TRAITS: Record<Job, JobTrait> = {
  knight: { name: "ตั้งรับสวนกลับ", description: "ป้องกันแล้วโจมตีครั้งถัดไปแรงขึ้น 25% ภายในการสู้เดียวกัน", preparePower: 0.25 },
  mage: { name: "แกนอาคม", description: "สกิลทำดาเมจเพิ่ม 10%", skillPower: 0.1 },
  ranger: { name: "เส้นทางการค้า", description: "รายได้เมืองเพิ่ม 20% ทุกรอบ" },
  berserker: { name: "เลือดเดือด", description: "ยิ่งเสียเลือดยิ่งตีแรง เพิ่มสูงสุด 30% ตามสัดส่วน HP ที่เสีย", missingPower: 0.3 },
  paladin: { name: "คำสัตย์พิทักษ์", description: "เมื่อตั้งรับฟื้น HP 8 ก่อนรับการโจมตี", guardHeal: 8 },
  assassin: { name: "จู่โจมจากเงา", description: "เจาะเกราะเพิ่ม 4 ในยกแรกของการต่อสู้", firstPierce: 4 },
  monk: { name: "ตั้งหลักสวนหมัด", description: "ป้องกันแล้วโจมตีครั้งถัดไปแรงขึ้น 30% ภายในการสู้เดียวกัน", preparePower: 0.3 },
  cleric: { name: "ภาวนาเยียวยา", description: "เมื่อตั้งรับฟื้น HP 12 ก่อนรับการโจมตี", guardHeal: 12 },
  druid: { name: "ชีพจรพงไพร", description: "ทุกครั้งที่ใช้สกิลฟื้น HP เพิ่ม 8", skillHeal: 8 },
  gunslinger: { name: "เล็งจุดตาย", description: "ป้องกันเพื่อเล็ง แล้วโจมตีครั้งถัดไปแรงขึ้น 40% ภายในการสู้เดียวกัน", preparePower: 0.4 },
  warlock: { name: "เครื่องสังเวย", description: "สกิลแรงขึ้น 18% แลก HP สูงสุด 5 เหลืออย่างน้อย 1", skillPower: 0.18, offering: 5 },
};

export interface JobPath {
  name: string;
  description: string;
  power?: number;
  pierce?: number;
  ward?: number;
  skillHeal?: number;
  income?: number;
}
export const JOB_PATHS: Record<Job, [JobPath, JobPath]> = {
  knight: [
    { name: "จอมดาบพิพากษา", description: "ดาเมจเพิ่ม 12% และเจาะเกราะเพิ่ม 2", power: 0.12, pierce: 2 },
    { name: "ป้อมปราการ", description: "ดาเมจที่ได้รับลดลง 15%", ward: 0.15 },
  ],
  mage: [
    { name: "มหาจอมอาคม", description: "ดาเมจเพิ่ม 15%", power: 0.15 },
    { name: "ผู้ถักทอชีวิต", description: "ใช้สกิลฟื้น HP เพิ่ม 16", skillHeal: 16 },
  ],
  ranger: [
    { name: "นายพรานลมกรด", description: "ดาเมจเพิ่ม 10% เจาะเกราะเพิ่ม 3", power: 0.1, pierce: 3 },
    { name: "เจ้าคาราวาน", description: "รายได้เมืองเพิ่มอีก 30 จุดเปอร์เซ็นต์ และลดดาเมจรับ 5%", income: 0.3, ward: 0.05 },
  ],
  berserker: [
    { name: "ขวานอสูร", description: "ดาเมจเพิ่ม 18%", power: 0.18 },
    { name: "นักรบเหล็กกล้า", description: "ลดดาเมจรับ 12% ใช้สกิลฟื้น HP เพิ่ม 8", ward: 0.12, skillHeal: 8 },
  ],
  paladin: [
    { name: "ผู้พิพากษาแสง", description: "ดาเมจเพิ่ม 12% เจาะเกราะเพิ่ม 2", power: 0.12, pierce: 2 },
    { name: "ผู้ถือคำสัตย์", description: "ลดดาเมจรับ 12% ใช้สกิลฟื้น HP เพิ่ม 8", ward: 0.12, skillHeal: 8 },
  ],
  assassin: [
    { name: "คมมีดดับชีพ", description: "ดาเมจเพิ่ม 12% เจาะเกราะเพิ่ม 4", power: 0.12, pierce: 4 },
    { name: "เงาไร้ร่องรอย", description: "ลดดาเมจรับ 15%", ward: 0.15 },
  ],
  monk: [
    { name: "หมัดทลายภูผา", description: "ดาเมจเพิ่ม 14% เจาะเกราะเพิ่ม 2", power: 0.14, pierce: 2 },
    { name: "จิตใจดุจขุนเขา", description: "ลดดาเมจรับ 12% ใช้สกิลฟื้น HP เพิ่ม 8", ward: 0.12, skillHeal: 8 },
  ],
  cleric: [
    { name: "ผู้ชำระบาป", description: "ดาเมจเพิ่ม 15% เจาะเกราะเพิ่ม 2", power: 0.15, pierce: 2 },
    { name: "นักบุญเยียวยา", description: "ใช้สกิลฟื้น HP เพิ่ม 18", skillHeal: 18 },
  ],
  druid: [
    { name: "หนามอาฆาต", description: "ดาเมจเพิ่ม 12% เจาะเกราะเพิ่ม 3", power: 0.12, pierce: 3 },
    { name: "ผู้พิทักษ์พฤกษา", description: "ใช้สกิลฟื้น HP เพิ่ม 12 และลดดาเมจรับ 8%", skillHeal: 12, ward: 0.08 },
  ],
  gunslinger: [
    { name: "นักแม่นปืน", description: "ดาเมจเพิ่ม 12% เจาะเกราะเพิ่ม 5", power: 0.12, pierce: 5 },
    { name: "นายอำเภอ", description: "ลดดาเมจรับ 15%", ward: 0.15 },
  ],
  warlock: [
    { name: "เจ้าคำสาป", description: "ดาเมจเพิ่ม 15% เจาะเกราะเพิ่ม 2", power: 0.15, pierce: 2 },
    { name: "ผู้กลืนวิญญาณ", description: "ใช้สกิลฟื้น HP เพิ่ม 14 และลดดาเมจรับ 5%", skillHeal: 14, ward: 0.05 },
  ],
};
export const playerJobPath = (player: Player) =>
  player.jobPath === undefined ? undefined : JOB_PATHS[player.job][player.jobPath];
