import { MAP } from "./map.ts";
import { sabotageEvent } from "./events.ts";
import type { Game, Player, Item } from "./types.ts";
function requireTarget(valid: unknown, message: string): asserts valid {
  if (!valid)
    throw Error(message);
}
function blockPrank(g: Game, player: Player, actor: string, description: string, node?: number) {
  if (!player.prankShield)
    return false;
  delete player.prankShield;
  sabotageEvent(g, actor, player.id, `${description} · โล่กันแกล้งป้องกันสำเร็จ`, node);
  return true;
}
export function expireSabotage(g: Game) {
  if (g.traps)
    g.traps = g.traps.filter(effect => effect.expiresRound > g.round);
  if (g.shopSeals)
    g.shopSeals = g.shopSeals.filter(effect => effect.expiresRound > g.round);
}
export function usePrankItem(g: Game, p: Player, item: Item, target?: string, node?: number) {
  if (item === "ward") {
    requireTarget(!p.prankShield, "มีโล่กันแกล้งอยู่แล้ว");
    p.prankShield = true;
    return;
  }
  if (item === "dispel") {
    if (target === p.id && node === undefined) {
      requireTarget(p.slow > 0 || g.incomeHeists?.some(h => h.victim === p.id), "ไม่มีคำสาปหรือใบสั่งฉกรายได้ให้ล้าง");
      p.slow = 0;
      if (g.incomeHeists)
        g.incomeHeists = g.incomeHeists.filter(h => h.victim !== p.id);
      sabotageEvent(g, p.id, p.id, "ล้างคำสาปและใบสั่งฉกรายได้สำเร็จ");
    }
    else {
      requireTarget(target === undefined && Number.isInteger(node), "เลือกช่องที่มีกลแกล้ง");
      requireTarget(g.traps?.some(t => t.node === node && t.expiresRound > g.round) || g.shopSeals?.some(t => t.node === node && t.expiresRound > g.round), "ช่องนี้ไม่มีกลแกล้ง");
      if (g.traps)
        g.traps = g.traps.filter(t => t.node !== node);
      if (g.shopSeals)
        g.shopSeals = g.shopSeals.filter(t => t.node !== node);
      sabotageEvent(g, p.id, undefined, "ล้างกลแกล้งออกจากเส้นทาง", node);
    }
    return;
  }
  if (item === "trap" || item === "seal") {
    requireTarget(target === undefined && Number.isInteger(node) && !!MAP[node!], "เลือกช่องบนแผนที่");
    const allowed = item === "seal" ? MAP[node!].kind === "shop" : ["forest", "town", "event", "treasure"].includes(MAP[node!].kind);
    requireTarget(allowed, "วางไอเทมนี้บนช่องที่เลือกไม่ได้");
    const active = item === "trap" ? g.traps : g.shopSeals;
    requireTarget(!active?.some(t => t.node === node && t.expiresRound > g.round), "ช่องนี้มีไอเทมชนิดนี้อยู่แล้ว");
    const effect = { node: node!, by: p.id, expiresRound: g.round + 2 };
    if (item === "trap")
      (g.traps ??= []).push(effect);
    else
      (g.shopSeals ??= []).push(effect);
    sabotageEvent(g, p.id, undefined, item === "trap" ? "วางกับดักทางแยก" : "ปิดร้านสำหรับคู่แข่งคนถัดไปหนึ่งครั้ง", node);
    return;
  }
  const victim = g.players.find(v => v.id === target && v.id !== p.id);
  requireTarget(victim && node === undefined, "เลือกคู่แข่งที่มีอยู่ในห้อง");
  requireTarget(item === "curse" || item === "heist", "เลือกไอเทมแกล้งที่มีให้");
  if (item === "heist") {
    requireTarget(Object.values(g.towns).some(t => t.owner === victim.id), "คู่แข่งนี้ไม่มีเมืองให้ฉกรายได้");
    requireTarget(!g.incomeHeists?.some(h => h.victim === victim.id), "มีใบสั่งฉกรายได้เป้าหมายนี้อยู่แล้ว");
  }
  if (blockPrank(g, victim, p.id, item === "curse" ? "คำสาปชะลอ" : "ใบสั่งฉกรายได้"))
    return;
  if (item === "curse")
    victim.slow = Math.max(victim.slow, 2);
  else
    (g.incomeHeists ??= []).push({ victim: victim.id, thief: p.id });
  sabotageEvent(g, p.id, victim.id, item === "curse" ? "สาปชะลอ 2 ก้าวในเทิร์นถัดไป" : "ฉกรายได้เมืองรอบถัดไป 50% สูงสุด 100 เหรียญ");
}
export function triggerRouteTraps(g: Game, p: Player, path: number[]) {
  for (const node of path) {
    const index = g.traps?.findIndex(t => t.node === node && t.by !== p.id && t.expiresRound > g.round) ?? -1;
    if (index < 0)
      continue;
    const [trap] = g.traps!.splice(index, 1);
    if (blockPrank(g, p, trap.by, "กับดักทางแยก", node))
      continue;
    if (trap.ambush) {
      const owner = g.players.find(player => player.id === trap.by);
      if (owner) owner.ambushMark = { target: p.id, expiresRound: g.round + 2 };
    }
    const damage = Math.max(0, Math.min(25, p.hp - 1));
    p.hp -= damage;
    p.slow = Math.max(p.slow, 1);
    sabotageEvent(g, trap.by, p.id, `เหยียบกับดัก เสีย ${damage} HP · ลดก้าวเทิร์นถัดไป 1`, node);
  }
}
export function visitSealedShop(g: Game, p: Player): "blocked" | "shielded" | undefined {
  const index = g.shopSeals?.findIndex(t => t.node === p.pos && t.by !== p.id && t.expiresRound > g.round) ?? -1;
  if (index < 0)
    return;
  const [seal] = g.shopSeals!.splice(index, 1);
  if (blockPrank(g, p, seal.by, "ตราปิดร้าน", p.pos))
    return "shielded";
  sabotageEvent(g, seal.by, p.id, "ร้านถูกปิด · เสียโอกาสซื้อในเทิร์นนี้", p.pos);
  return "blocked";
}
export function divertTownIncome(g: Game, p: Player, income: number) {
  const index = g.incomeHeists?.findIndex(h => h.victim === p.id) ?? -1;
  if (index < 0)
    return income;
  const [heist] = g.incomeHeists!.splice(index, 1);
  const thief = g.players.find(t => t.id === heist.thief);
  if (!thief)
    return income;
  const stolen = Math.min(100, Math.floor(income * 0.5));
  thief.coins += stolen;
  sabotageEvent(g, thief.id, p.id, `ฉกรายได้เมือง ${stolen} เหรียญ`);
  return income - stolen;
}
export function prankTargets(g: Game, p: Player, item: Item): {
  label: string;
  target?: string;
  node?: number;
}[] {
  if (item === "curse" || item === "heist")
    return g.players.filter(v => v.id !== p.id &&
      (item === "curse" || (Object.values(g.towns).some(t => t.owner === v.id) && !g.incomeHeists?.some(h => h.victim === v.id))))
      .map(v => ({ target: v.id, label: v.name }));
  if (item === "trap" || item === "seal")
    return MAP.filter(n => (item === "seal" ? n.kind === "shop" : ["forest", "town", "event", "treasure"].includes(n.kind)) &&
      !(item === "seal" ? g.shopSeals : g.traps)?.some(t => t.node === n.id && t.expiresRound > g.round))
      .map(n => ({ node: n.id, label: `ช่อง ${n.id + 1} · ${n.name}` }));
  if (item === "dispel") {
    const nodes = new Set([...(g.traps ?? []), ...(g.shopSeals ?? [])].filter(t => t.expiresRound > g.round).map(t => t.node));
    return [
      ...(p.slow > 0 || g.incomeHeists?.some(h => h.victim === p.id) ? [{ target: p.id, label: "ล้างคำสาปและใบสั่งฉกรายได้ของตัวเอง" }] : []),
      ...[...nodes].map(node => ({ node, label: `ล้างกลแกล้งช่อง ${node + 1} · ${MAP[node].name}` })),
    ];
  }
  return [];
}
