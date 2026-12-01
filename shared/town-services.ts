import { townToll } from "./gear.ts";
import { MAP } from "./map.ts";
import { maxHp } from "./player-stats.ts";
import { ITEMS, MAX_PLAYER_LEVEL, type Game, type Player } from "./types.ts";

export const TOWN_SERVICES: Partial<Record<number, { name: string; detail: string; icon: string }>> = {
  1: { name: "เสริมเกราะ", detail: "โรงไม้ยอดสน · เกราะพร้อมออกเดินทาง", icon: "shield" },
  5: { name: "เรือข้ามเกาะ", detail: "ประภาคารสายลม · ลัดทางสู่อำพันและเมืองเงิน", icon: "anchor" },
  9: { name: "พักรักษา", detail: "ศาลาจันทร์เสี้ยว · พักฟื้นพลังชีวิตเต็ม", icon: "heart" },
  13: { name: "ตลาดและท่าเรือ", detail: "ตลาดโดมทอง · ค้าขายและเรือข้ามเกาะ", icon: "anchor" },
  17: { name: "พรคุ้มภัย", detail: "หอระฆังกลางหมอก · ลดดาเมจ PvE ครั้งถัดไป", icon: "shield" },
  21: { name: "เตรียมเสบียง", detail: "กังหันบุปผา · เติมเลือดพร้อมยาติดกระเป๋า", icon: "leaf" },
  25: { name: "ตีอาวุธ", detail: "โรงตีเหล็กเงิน · อาวุธพร้อมชิงมงกุฎ", icon: "sword" },
  29: { name: "ดูดาวและคัมภีร์", detail: "หอดูดาว · พยากรณ์เหตุการณ์และฝึกฝน", icon: "star" },
};

export interface TownServiceOption {
  service: string;
  target?: number;
  title: string;
  detail: string;
  icon: string;
  cost: number;
  toll: number;
  total: number;
  disabled?: string;
}

/** Quotes are shared with the authoritative transaction and contain no mutations. */
export function townServiceOptions(game: Game, player: Player, node = player.pos): TownServiceOption[] {
  const town = game.towns[node];
  if (!town || !TOWN_SERVICES[node] || game.cityBoss?.node === node) return [];
  const own = town.owner === player.id;
  const toll = own ? 0 : townToll(player, town.level);
  const quote = (service: string, title: string, detail: string, price: number,
    icon: string, disabled?: string, target?: number): TownServiceOption => {
    const cost = own ? Math.ceil(price / 2) : price;
    return { service, title, detail, icon, cost, toll, total: cost + toll, target,
      disabled: disabled ?? (player.coins < cost + toll ? "เหรียญไม่พอสำหรับยอดรวม" : undefined) };
  };
  const bagFull = player.items.length >= 4 ? "กระเป๋าเต็ม 4 ชิ้น" : undefined;
  const ferries = (targets:number[]) => targets.map(target=>quote("ferry",`เรือไป${MAP[target].name}`,
    `ไปช่อง ${target+1} แล้วจบเทิร์น · ลงเรือโดยไม่เกิดเหตุการณ์ปลายทาง`,80,"anchor",
    game.cityBoss?.node===target ? "ท่าเรือปลายทางถูกบอสปิดล้อม" : undefined,target));
  switch (node) {
    case 1:
    case 25: {
      const gear = node === 1 ? "armor" : "weapon";
      const slots:readonly ("weapon"|"armor")[] = node === 25 ? ["weapon","armor"] : [gear];
      return slots.map(slot=>quote(slot,slot === "armor" ? "เสริมเกราะ" : "ตีอาวุธ",
        `เพิ่ม${slot === "armor" ? "เกราะ" : "อาวุธ"}เป็นระดับ ${Math.min(3, player[slot] + 1)} · สูงสุดระดับ 3`,
        (player[slot] + 1) * 160, slot === "armor" ? "shield" : "sword",
        player[slot] >= 3 ? "อุปกรณ์เต็มระดับแล้ว" : undefined));
    }
    case 5:
      return ferries([13,25]);
    case 9:
      return [quote("heal", "พักรักษา", `ฟื้น HP เต็ม ${maxHp(player)}`, 60, "heart",
        player.hp >= maxHp(player) ? "พลังชีวิตเต็มแล้ว" : undefined)];
    case 13:
      return [...([['potion', 65], ['dice', 110], ['curse', 95]] as const).map(([item, price]) =>
        quote(item, ITEMS[item].name, ITEMS[item].description, price, "bag", bagFull)),...ferries([5,25])];
    case 17:
      return [quote("ward", "รับพรคุ้มภัย", "ลดดาเมจที่รับ 20% ตลอดการสู้ PvE ครั้งถัดไป", 70, "shield",
        player.townWard ? "มีพรคุ้มภัยอยู่แล้ว" : undefined)];
    case 21:
      return [quote("supplies", "เตรียมเสบียง", "รับยาฟื้นพลัง 1 ชิ้น พร้อมฟื้น HP 25", 90, "leaf", bagFull)];
    case 29:
      return [quote("study", "ศึกษาคัมภีร์", "รับ 2 XP · ใช้ได้หนึ่งครั้งต่อรอบ", 120, "star",
        player.level >= MAX_PLAYER_LEVEL ? "เลเวลเต็มแล้ว" :
          player.observatoryRound === game.round ? "ศึกษาคัมภีร์ในรอบนี้แล้ว" : undefined),
        quote("forecast","ดูเหตุการณ์ล่วงหน้า",`รับพยากรณ์ส่วนตัวสำหรับรอบ ${game.round+1} · จบเทิร์น`,80,"star",
          player.forecast?.round===game.round+1 ? "รู้พยากรณ์รอบถัดไปแล้ว" : undefined)];
    default:
      return [];
  }
}
