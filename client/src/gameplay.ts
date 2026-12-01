import { SECRET_QUESTS, questProgress, comebackOffer } from "../../shared/quests.ts";
import { WEAPON_EFFECTS, ARMOR_EFFECTS, ENCHANTMENT_PRICE } from "../../shared/gear.ts";
import { prankTargets } from "../../shared/sabotage.ts";
import { MAP, DISTRICTS } from "../../shared/map.ts";
import { ITEMS, type Game, type Player, type Item, type SecretQuest } from "../../shared/types.ts";
import { escapeHtml as esc, icon } from "./ui.ts";
function questGoals(quest: SecretQuest) {
  if (quest.id === "duelist")
    return "";
  const goals = quest.id === "conquer"
    ? DISTRICTS.map((name, index) => ({ name, done: quest.districts.includes(index) }))
    : ([['slime', 'สไลม์'], ['wolf', 'หมาป่า'], ['golem', 'โกเลม']] as const)
      .map(([species, name]) => ({ name, done: quest.species.includes(species) }));
  const completed = goals.filter(goal => goal.done).map(goal => goal.name);
  const remaining = goals.filter(goal => !goal.done).map(goal => goal.name);
  return `<div class="quest-goals"><p>สำเร็จแล้ว · ${esc(completed.join(" · ") || "ยังไม่มี")}</p>
  ${quest.completed ? "" : `<p>ยังขาด · ${esc(remaining.join(" · "))}${quest.id === "conquer" ? ` · เลือกอีก ${3 - completed.length} ภูมิภาค` : ""}</p>`}</div>`;
}
export function questPanel(g: Game, p: Player, canChoose: boolean) {
  const quest = p.secretQuest;
  const definition = quest ? SECRET_QUESTS[quest.id] : undefined;
  const current = p.comebackContract;
  const offer = comebackOffer(g, p);
  const expired = current && current.expiresRound <= g.round;
  const target = current?.kind === "bounty" ? g.players.find(v => v.id === current.target)?.name :
    current?.node === undefined ? "บอสเมือง" : `${MAP[current.node].name} · ช่อง ${current.node + 1}`;
  const contract = current ? `<article class="contract-card"><strong>${current.kind === "bounty" ? "ค่าหัว" : "ล่าบอสเมือง"} · ${esc(target ?? "คู่แข่ง")}</strong>
  <p>${current.completed ? "สำเร็จ · รับรางวัลแล้ว" : expired ? "สัญญาหมดอายุแล้ว" : `หมดอายุเมื่อเริ่มรอบ ${current.expiresRound} · เหลือ ${current.expiresRound - g.round} รอบ`}</p></article>` : "";
  const disabled = offer.disabled || !canChoose;
  return `<div class="quest-panel"><h2>${icon("star")} ภารกิจของคุณ</h2>
  <article class="secret-quest"><span class="quest-privacy">${icon("shield")} เห็นเฉพาะคุณ</span>
   ${quest && definition ? `<h3>${esc(definition.name)}</h3><p>${esc(definition.description)}</p>
   <div class="quest-progress"><b>${Math.min(quest.id === "duelist" ? 1 : 3, questProgress(quest))}/${quest.id === "duelist" ? 1 : 3}</b>
   <span>${quest.completed ? "สำเร็จ · รับรางวัลแล้ว" : "กำลังดำเนินการ"}</span></div>${questGoals(quest)}<p class="quest-reward">${esc(definition.reward)}</p>`
    : '<p>เริ่มแมตช์ใหม่เพื่อรับภารกิจลับ</p>'}</article>
  <section class="comeback-board"><h3>สัญญาพลิกเกม</h3><p>ตามหลังผู้นำ ${offer.gap.toLocaleString()} ทรัพย์สิน · ต้องห่างอย่างน้อย 300 ตั้งแต่รอบ 3</p>
   ${contract}<p>${esc(offer.disabled ?? (!canChoose ? "รับงานก่อนทอยในเทิร์นของคุณ" : "เลือกหนึ่งงาน · รับรางวัลสัญญาได้หนึ่งครั้งต่อแมตช์"))}</p>
   <div class="contract-options"><button class="secondary" data-cmd="accept-contract" data-kind="bounty"${disabled ? " disabled" : ""}>
    <strong>ค่าหัว ${esc(offer.leader.name)}</strong><small>ชนะ PvP ภายใน 3 รอบ · 300 เหรียญ + ตรา 1</small></button>
   <button class="secondary" data-cmd="accept-contract" data-kind="hunt"${disabled || !g.cityBoss ? " disabled" : ""}>
    <strong>ล่าอสูรเสี่ยงสูง</strong><small>${g.cityBoss ? `ปราบบอสเมืองช่อง ${g.cityBoss.node + 1} ภายใน 3 รอบ · 350 เหรียญ + แต้มสกิล 1` : "รอบอสเมืองปรากฏเพื่อรับสัญญา"}</small></button></div>
  </section></div>`;
}
export function enchantmentShop(p: Player) {
  const slots = [
    { slot: "weapon", title: "อาคมอาวุธ", equipped: p.weaponEffect, level: p.weapon, catalog: WEAPON_EFFECTS },
    { slot: "armor", title: "อาคมเกราะ", equipped: p.armorEffect, level: p.armor, catalog: ARMOR_EFFECTS },
  ] as const;
  return `<section class="enchantment-shop"><h3>จัดชุดอุปกรณ์</h3><p>อาวุธและเกราะมีคุณสมบัติแยกกัน · เปลี่ยนครั้งละ ${ENCHANTMENT_PRICE} เหรียญ</p>
  ${slots.map(slot => `<h4>${slot.title}${slot.level === 0 ? " · ต้องมีอุปกรณ์ระดับ 1" : ""}</h4><div class="enchantment-options">${Object.entries(slot.catalog).map(([effect, info]) => `<button class="shop-item" data-cmd="buy-enchantment" data-slot="${slot.slot}" data-effect="${effect}"${slot.level < 1 || slot.equipped === effect || p.coins < ENCHANTMENT_PRICE ? " disabled" : ""}>
    ${icon(info.icon)}<span>${esc(info.name)}<small>${esc(info.description)}</small></span><b>${slot.equipped === effect ? "ติดตั้งแล้ว" : `${ENCHANTMENT_PRICE} ◉`}</b></button>`).join("")}</div>`).join("")}</section>`;
}
export function routeDanger(g: Game, p: Player, path: number[]) {
  const threats = (g.traps ?? []).filter(t => t.by !== p.id && t.expiresRound > g.round && path.includes(t.node));
  const warnings = threats.map(t => `กับดักช่อง ${t.node + 1} ของ ${g.players.find(v => v.id === t.by)?.name ?? "คู่แข่ง"} · เสียสูงสุด 25 HP + ช้าลง 1`);
  const seal = g.shopSeals?.find(t => t.node === path.at(-1) && t.by !== p.id && t.expiresRound > g.round);
  if (seal)
    warnings.push(`ปิดร้านช่อง ${seal.node + 1} โดย ${g.players.find(v => v.id === seal.by)?.name ?? "คู่แข่ง"} · เสียโอกาสซื้อครั้งนี้`);
  if (warnings.length && p.prankShield)
    warnings.push("โล่กันแกล้งป้องกันเหตุการณ์แรกได้หนึ่งครั้ง");
  return warnings.join(" · ");
}
export function prankTargetMarkup(g: Game, p: Player, item: Item) {
  const targets = prankTargets(g, p, item);
  return `<h2>${esc(ITEMS[item].name)}</h2><p>${esc(ITEMS[item].description)}</p>
  ${targets.length ? `<div class="prank-targets">${targets.map(target => `<button class="secondary" data-cmd="use-prank" data-item="${item}"${target.target === undefined ? "" : ` data-target="${esc(target.target)}"`}${target.node === undefined ? "" : ` data-node="${target.node}"`}>${esc(target.label)}</button>`).join("")}</div>` : '<p class="hint">ไม่มีเป้าหมายที่ใช้ไอเทมนี้ได้ในตอนนี้</p>'}`;
}
