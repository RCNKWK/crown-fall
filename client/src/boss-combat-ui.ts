import { BOSS_TILE_ID } from "../../shared/map.ts";
import { BOSS_MIN_LEVEL, canChallengeBoss, pveOpponent } from "../../shared/encounters.ts";
import { maxHp } from "../../shared/player-stats.ts";
import type { CombatFighter, Game, Job, Player } from "../../shared/types.ts";
import { escapeHtml as esc, icon } from "./ui.ts";

export function bossReadinessMarkup(game: Game, player: Player) {
  const ready = canChallengeBoss(player);
  const levelReady = player.level >= BOSS_MIN_LEVEL;
  const sigils = player.sigils ?? 1;
  const boss = pveOpponent(game,"boss",BOSS_TILE_ID);
  const requirements = [
    { met: levelReady, text: `เลเวล ${player.level}/${BOSS_MIN_LEVEL}`, missing: `ขาดเลเวลอีก ${Math.max(0,BOSS_MIN_LEVEL-player.level)}` },
    { met: sigils >= 1, text: `ตราผู้ท้าชิง ${sigils}/1`, missing: "ขาดตราผู้ท้าชิง" },
  ];
  const preparation = [
    { met: player.weapon >= 2, text: `อาวุธ +${player.weapon} · แนะนำ +2 ขึ้นไป` },
    { met: player.armor >= 2, text: `เกราะ +${player.armor} · แนะนำ +2 ขึ้นไป` },
    { met: player.hp >= maxHp(player)*0.7, text: `HP ${player.hp}/${maxHp(player)} · แนะนำอย่างน้อย 70%` },
    { met: player.items.includes("potion"), text: `ยาฟื้นพลัง ${player.items.filter(item=>item==="potion").length} ขวด · ใช้ก่อนเข้าสู้` },
  ];
  return `<section class="boss-readiness"><h2 tabindex="-1" autofocus>${icon("crown")} เตรียมท้าราชามังกร</h2>
    <p class="boss-readiness-status ${ready ? "ready" : "missing"}">${ready ? "เงื่อนไขครบ · เข้าท้าบอสได้" : "ยังขาดเงื่อนไขเข้าท้าบอส"}</p>
    <ul class="boss-checklist">${requirements.map(row=>`<li class="${row.met ? "met" : "unmet"}"><b>${row.met ? "✓" : "○"}</b><span>${esc(row.text)}${row.met ? "" : `<strong>${esc(row.missing)}</strong>`}</span></li>`).join("")}</ul>
    <p>รับตราเมื่อชนะมอนสเตอร์ ${Math.min(3,player.monsterWins ?? 0)}/3 ครั้ง หรือปราบบอสที่บุกเมือง</p>
    <div class="boss-location"><strong>เดินไปช่อง ${BOSS_TILE_ID+1} · ลานราชามังกร</strong><p>ราชามังกร HP ${boss.hp}/${boss.maxHp} · โจมตี ${boss.attack} · เกราะ ${boss.defense}</p></div>
    <h3>แนะนำเพื่อเตรียมตัว</h3><ul class="boss-checklist preparation">${preparation.map(row=>`<li class="${row.met ? "met" : "unmet"}"><b>${row.met ? "✓" : "○"}</b><span>${esc(row.text)}</span></li>`).join("")}</ul>
    <p>เข้าเงื่อนไขแล้วเลือกท้าบอสเมื่อหยุดที่ช่อง 36 ผู้ปิดฉากราชามังกรชนะเกม</p></section>`;
}

export const SKILL_EFFECTS: Record<Job,{motif:string;color:string;glyph:string}> = {
  knight: {motif:"judgment-blade",color:"#ffe08d",glyph:"sword"},
  mage: {motif:"meteor-shower",color:"#9fc9ff",glyph:"star"},
  ranger: {motif:"wind-arrows",color:"#adf0b5",glyph:"leaf"},
  berserker: {motif:"blood-cleave",color:"#ff795b",glyph:"sword"},
  paladin: {motif:"radiant-shield",color:"#fff3ad",glyph:"shield"},
  assassin: {motif:"shadow-daggers",color:"#cfabff",glyph:"sword"},
  monk: {motif:"impact-rings",color:"#ffb568",glyph:"star"},
  cleric: {motif:"holy-beam",color:"#fff5d9",glyph:"heart"},
  druid: {motif:"forest-vines",color:"#84edaf",glyph:"leaf"},
  gunslinger: {motif:"bullet-trails",color:"#ffda83",glyph:"star"},
  warlock: {motif:"curse-sigil",color:"#d89bff",glyph:"fang"},
};
export function skillEffectMarkup(fighter?: CombatFighter) {
  if (fighter?.choice !== "skill" || !fighter.job || !fighter.skillName) return "";
  const effect = SKILL_EFFECTS[fighter.job];
  return `<span class="job-skill-effect ${effect.motif}" data-job="${fighter.job}" style="--skill-color:${effect.color}" aria-hidden="true">
    <span class="skill-aura"></span><span class="skill-emblem">${icon(effect.glyph)}</span>
    ${[0,1,2,3,4,5].map(index=>`<i class="skill-particle" style="--particle:${index}"></i>`).join("")}</span>`;
}
