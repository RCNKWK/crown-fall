import { MAP } from "./map.ts";
import { maxHp } from "./player-stats.ts";
import { log } from "./events.ts";
import type { Action, Game, PathSite, PathWorldCommand, Player } from "./types.ts";
export interface PathActionOption {
  command: PathWorldCommand;
  node?: number;
  target?: string;
  label: string;
  detail: string;
  disabled?: string;
}
const stationaryPhases = new Set(["roll", "encounter", "shop", "town"]);
function committed(g: Game, p: Player) {
  return g.pendingBattles?.some(b => b.player === p.id || b.battle.target === p.id);
}
function activeSite(g: Game, site: PathSite) {
  return site.charges > 0 && site.expiresRound > g.round && !!g.players.find(p => p.id === site.owner);
}
function unavailable(g: Game, p: Player) {
  if (g.players[g.turn] !== p || p.hp <= 0 || p.recoveryTurns !== undefined)
    return "ต้องเป็นเทิร์นของผู้เล่นที่พร้อม";
  if (!stationaryPhases.has(g.phase) || g.battle || committed(g, p))
    return "ใช้ได้ก่อนทอยหรือขณะหยุดพักเท่านั้น";
  if (g.usedPathAction)
    return "ใช้ความสามารถแผนที่ในเทิร์นนี้แล้ว";
  return undefined;
}
export function pathActionOptions(g: Game, p: Player): PathActionOption[] {
  const options: PathActionOption[] = [];
  const add = (command: PathWorldCommand, label: string, detail: string, disabled?: string, node?: number, target?: string) => options.push({ command, label, detail, disabled: unavailable(g, p) ?? disabled, node, target });
  const cost = (amount: number) => p.coins < amount ? `ต้องมี ${amount} เหรียญ` : undefined;
  const sites = (g.pathSites ?? []).filter(site => activeSite(g, site));
  if (p.job === "knight" && p.jobPath === 1) {
    const town = g.towns[p.pos];
    add("fortify", "ฝากพลังโล่", "พลัง 1 → เกราะเมือง 20 · สูงสุด 60", town?.owner !== p.id ? "ต้องอยู่เมืองของตัวเอง" : (p.pathEnergy ?? 0) < 1 ? "ต้องมีพลังโล่ 1" : (town.ward ?? 0) >= 60 ? "เกราะเมืองเต็มแล้ว" : undefined);
  }
  if (p.job === "ranger" && p.jobPath === 0) {
    for (const node of [p.pos, ...(MAP[p.pos]?.links ?? [])]) {
      if (!MAP[node] || !["forest", "town", "event", "treasure"].includes(MAP[node].kind))
        continue;
      add("trap", `วางบ่วง · ${MAP[node].name}`, "40 เหรียญ · เหยื่อเสีย HP และถูกทำเครื่องหมาย 2 รอบ", cost(40) ?? (g.traps?.some(t => t.node === node && t.expiresRound > g.round) ? "ช่องนี้มีกับดักแล้ว" : undefined), node);
    }
    const mark = p.ambushMark;
    const target = g.players.find(v => v.id === mark?.target && v.id !== p.id);
    if (mark && mark.expiresRound > g.round && target) {
      add("ambush", `ไล่ล่า ${target.name}`, "ย้ายไปหาเป้าหมายและใช้การเดินเทิร์นนี้เพื่อดวล", target.hp <= 0 || target.recoveryTurns !== undefined || committed(g, target) ? "เป้าหมายกำลังต่อสู้หรือพักฟื้น" : undefined, undefined, target.id);
    }
  }
  const cargoStation = ["town", "shop"].includes(MAP[p.pos]?.kind);
  const stationRequired = cargoStation ? undefined : "ต้องอยู่เมืองหรือร้านค้า";
  if (p.cargo) {
    add("sellCargo", "ขายสินค้า", "รับ 160 เหรียญที่เมืองหรือร้านค้าในเขตอื่น · สินค้าหายเมื่อพ่ายแพ้", stationRequired ?? (p.cargo.district === MAP[p.pos]?.district ? "ต้องเดินทางไปเขตอื่น" : undefined));
  }
  else if (p.job === "ranger" && p.jobPath === 1) {
    add("loadCargo", "บรรทุกสินค้า", "จ่าย 60 เหรียญที่เมืองหรือร้านค้า · ขายในเขตอื่นได้ 160", stationRequired ?? cost(60));
  }
  const buildKind = p.job === "cleric" && p.jobPath === 0 ? "shrine" : p.job === "druid" && p.jobPath === 1 ? "grove" : undefined;
  if (buildKind) {
    const price = buildKind === "shrine" ? 80 : 60;
    const disabled = cost(price) ?? (sites.some(s => s.owner === p.id && s.kind === buildKind) ? "มีสถานที่ชนิดนี้อยู่แล้ว" : sites.some(s => s.node === p.pos) ? "ช่องนี้มีสถานที่แล้ว" : ["castle", "boss"].includes(MAP[p.pos]?.kind) || !MAP[p.pos] ? "สร้างบนช่องนี้ไม่ได้" : undefined);
    add(buildKind === "shrine" ? "buildShrine" : "plantGrove", buildKind === "shrine" ? "สร้างศาลศรัทธา" : "ปลูกพงไพร", `${price} เหรียญ · ใช้ 3 ครั้ง · อายุ 4 รอบ`, disabled);
  }
  for (const site of sites.filter(s => s.node === p.pos)) {
    const own = site.owner === p.id;
    add("useSite", site.kind === "shrine" ? "รับพรศาลศรัทธา" : "พักในพงไพร", `ฟื้น 20 HP · ${own ? "เจ้าของใช้ฟรี" : "จ่าย 10 เหรียญ"}${site.kind === "shrine" ? " · เจ้าของได้รับพลังศรัทธา 1" : ""}`, !own ? cost(10) : undefined, site.node);
    if (own && site.kind === "grove")
      add("harvest", "เก็บเกี่ยวพงไพร", "เก็บสถานที่เพื่อรับพลังธรรมชาติ 2 · สูงสุด 3", undefined, site.node);
    if (!own && site.kind === "grove")
      add("destroySite", "ทำลายพงไพร", "ลบสถานที่ของคู่แข่ง", undefined, site.node);
    if (!own && site.kind === "shrine")
      add("claimSite", "ยึดศาลศรัทธา", "40 เหรียญ · รับกรรมสิทธิ์และจำนวนใช้ที่เหลือ", cost(40) ?? (sites.some(s => s.kind === "shrine" && s.owner === p.id) ? "มีศาลศรัทธาอยู่แล้ว" : undefined), site.node);
  }
  if (p.job === "gunslinger" && p.jobPath === 1) {
    for (const target of g.players.filter(v => v.id !== p.id && v.hp > 0 && v.recoveryTurns === undefined && v.coins > p.coins))
      add("mark", `ค่าหัว ${target.name}`, "ทำเครื่องหมายคู่แข่งที่ร่ำรวยกว่า · อ่านคำสั่งถูกเพื่อรับโบนัสรีโหลด", p.pathTarget === target.id ? "ทำเครื่องหมายเป้าหมายนี้แล้ว" : undefined, undefined, target.id);
  }
  return options;
}
export function executePathAction(g: Game, p: Player, action: Extract<Action, {
  type: "pathAction";
}>): {
  ambushTarget?: string;
} {
  const option = pathActionOptions(g, p).find(o => o.command === action.command && o.node === action.node && o.target === action.target);
  if (!option || option.disabled)
    throw Error(option?.disabled ?? "เลือกความสามารถหรือเป้าหมายไม่ถูกต้อง");
  const site = g.pathSites?.find(s => s.node === action.node && activeSite(g, s));
  const result: {
    ambushTarget?: string;
  } = {};
  switch (action.command) {
    case "fortify":
      p.pathEnergy = (p.pathEnergy ?? 0) - 1;
      g.towns[p.pos].ward = Math.min(60, (g.towns[p.pos].ward ?? 0) + 20);
      break;
    case "trap":
      p.coins -= 40;
      (g.traps ??= []).push({ node: action.node!, by: p.id, expiresRound: g.round + 2, ambush: true });
      break;
    case "ambush":
      p.pos = g.players.find(v => v.id === action.target)!.pos;
      delete p.ambushMark;
      g.dice = 0;
      g.destinations = [];
      result.ambushTarget = action.target;
      break;
    case "loadCargo":
      p.coins -= 60;
      p.cargo = { district: MAP[p.pos].district, value: 160 };
      break;
    case "sellCargo":
      p.coins += 160;
      delete p.cargo;
      break;
    case "buildShrine":
    case "plantGrove": {
      const kind = action.command === "buildShrine" ? "shrine" : "grove";
      p.coins -= kind === "shrine" ? 80 : 60;
      (g.pathSites ??= []).push({ kind, node: p.pos, owner: p.id, charges: 3, expiresRound: g.round + 4 });
      break;
    }
    case "useSite": {
      const owner = g.players.find(player => player.id === site!.owner)!;
      if (owner.id !== p.id) {
        p.coins -= 10;
        owner.coins += 10;
      }
      p.hp = Math.min(maxHp(p), p.hp + 20);
      if (site!.kind === "shrine") {
        owner.pathEnergy = Math.min(3, (owner.pathEnergy ?? 0) + 1);
      }
      site!.charges--;
      break;
    }
    case "claimSite":
      p.coins -= 40;
      site!.owner = p.id;
      break;
    case "harvest":
      p.pathEnergy = Math.min(3, (p.pathEnergy ?? 0) + 2);
      g.pathSites = g.pathSites!.filter(s => s !== site);
      break;
    case "destroySite":
      g.pathSites = g.pathSites!.filter(s => s !== site);
      break;
    case "mark":
      p.pathTarget = action.target;
      break;
  }
  g.usedPathAction = true;
  log(g, `${p.name} · ${option.label} · ${option.detail}`);
  return result;
}
export function expirePathSites(g: Game) {
  if (g.pathSites)
    g.pathSites = g.pathSites.filter(site => activeSite(g, site));
  for (const p of g.players) {
    if (p.ambushMark && (p.ambushMark.expiresRound <= g.round || !g.players.some(v => v.id === p.ambushMark!.target)))
      delete p.ambushMark;
    if (p.pathTarget && !g.players.some(v => v.id === p.pathTarget))
      delete p.pathTarget;
  }
}
export function dropCargo(g: Game, loser: Player, winner?: Player) {
  if (!loser.cargo)
    return;
  const recipient = winner && !winner.cargo ? winner : undefined;
  if (recipient)
    recipient.cargo = { ...loser.cargo };
  delete loser.cargo;
  log(g, recipient
    ? `${recipient.name} ยึดสินค้าคาราวานจาก ${loser.name}`
    : `${loser.name} สูญเสียสินค้าคาราวานเมื่อพ่ายแพ้`);
}
