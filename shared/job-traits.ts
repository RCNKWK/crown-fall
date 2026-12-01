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
  knight: { name: "พลังโล่", description: "ป้องกันสะสมพลังโล่ 3 ขั้น ใช้สวนกลับ หรือเลือกโล่สะท้อนรับท่าใหญ่", preparePower: 0.25 },
  mage: { name: "ปฏิกิริยาธาตุ", description: "จุดไฟแล้วตามด้วยน้ำแข็งเพื่อระเบิดไอน้ำ · ศัตรูตั้งรับเพื่อลดอายุไฟ", skillPower: 0.1 },
  ranger: { name: "พรานวางบ่วง", description: "วางบ่วงรอศัตรูโจมตีแล้วซุ่มยิง · ศัตรูป้องกันเพื่อปลดบ่วง · รายได้เมืองเพิ่ม 20%" },
  berserker: { name: "ความเดือด", description: "รับดาเมจสะสมความเดือด 5 ขั้น · สละเลือดเร่งพลังหรือระบายโทสะเพื่อฟื้นตัว", missingPower: 0.3 },
  paladin: { name: "คำสัตย์ผู้พิทักษ์", description: "ประกาศคำสัตย์แล้วป้องกันให้สำเร็จใน 2 ยก เพื่อสะสมพลังพิพากษา", guardHeal: 8 },
  assassin: { name: "พิษปิดบัญชี", description: "วางพิษสูงสุด 3 ชั้น ก่อนใช้ท่าปิดบัญชี · ศัตรูตั้งรับหรือล้างสถานะเพื่อแก้ทาง" },
  monk: { name: "กระบวนหมัด", description: "สลับโจมตีกับป้องกันเพื่อเพิ่มคอมโบ 4 ขั้น แล้วปลดพลังด้วยท่าปิดกระบวน" },
  cleric: { name: "ศรัทธา", description: "ป้องกันสะสมศรัทธาเพื่อเพิ่มการรักษา ล้างสถานะ และรับพรช่วยรอดตายหนึ่งครั้ง", guardHeal: 12 },
  druid: { name: "จำแลงพงไพร", description: "ร่างหมีรับดาเมจลดลง 30% · ร่างหมาป่าตีแรงขึ้น 30% และดูดเลือด 20%" },
  gunslinger: { name: "กระสุนและศูนย์เล็ง", description: "บริหารกระสุน 3 นัด · ป้องกันรีโหลดและเล็ง · ยิงประคองศูนย์ก่อนดับเบิลช็อต" },
  warlock: { name: "ตราคำสาป", description: "สละ HP ประทับคำสาปสูงสุด 3 ตรา แล้วระเบิดตราเพื่อโจมตีและดูดเลือด" },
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
