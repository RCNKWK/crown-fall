import {pathOptions,pathSkillInfo} from "../../shared/path-combat.ts";
import {pathTileMarkup} from "./path-world-ui.ts";
import { JOB_PATHS, JOB_TRAITS, playerJobPath } from "../../shared/job-traits.ts";
import { RELICS, RELIC_PRICE, WEAPON_EFFECTS, ARMOR_EFFECTS } from "../../shared/gear.ts";
import type { Game, Player, Relic, PathOption, SkillSlot } from "../../shared/types.ts";
import { escapeHtml as esc, icon } from "./ui.ts";

export function jobPathChoices(player: Player, canChoose: boolean) {
  if (player.jobPath !== undefined) {
    const path = playerJobPath(player)!;
    return `<div class="chosen-job-path">${icon("star")}<div><strong>${esc(path.name)}</strong><p>${esc(path.description)}</p><p>ข้อแลกเปลี่ยน · ${esc(path.tradeoff)}</p><p>แก้ทาง · ${esc(path.counterplay)}</p><p>${path.skills.map(esc).join(" · ")}</p></div></div>`;
  }
  return `<section class="job-path-picker"><h3>เลือกสายพัฒนา${player.level < 3 ? " · ปลดที่เลเวล 3" : ""}</h3>
    <p>เลือกได้หนึ่งสายตลอดแมตช์ · ใช้ร่วมกับสกิลที่อัปไว้</p><div class="job-path-options">${JOB_PATHS[player.job].map((path, index) =>
      `<button class="secondary" data-cmd="choose-path" data-path="${index}"${canChoose && player.level >= 3 ? "" : " disabled"}>
      <strong>${esc(path.name)}</strong><small>${esc(path.description)}</small><small>ข้อแลกเปลี่ยน · ${esc(path.tradeoff)}</small><small>แก้ทาง · ${esc(path.counterplay)}</small><small>${path.skills.map(esc).join(" · ")}</small></button>`,
    ).join("")}</div></section>`;
}

export function playerBuildMarkup(player: Player) {
  const trait = JOB_TRAITS[player.job];
  const relic = player.relic ? RELICS[player.relic] : undefined;
  return `<div class="player-build-summary"><p><strong>${esc(trait.name)}</strong> · ${esc(trait.description)}</p>
    ${relic ? `<p>${icon(relic.icon)} <strong>${esc(relic.name)}</strong> · ${esc(relic.description)}</p>` : ""}
    ${player.weaponEffect ? `<p>${icon("sword")} <strong>${esc(WEAPON_EFFECTS[player.weaponEffect].name)}</strong> · ${esc(WEAPON_EFFECTS[player.weaponEffect].description)}</p>` : ""}
    ${player.armorEffect ? `<p>${icon("shield")} <strong>${esc(ARMOR_EFFECTS[player.armorEffect].name)}</strong> · ${esc(ARMOR_EFFECTS[player.armorEffect].description)}</p>` : ""}
    ${player.pathEnergy !== undefined ? `<p>พลังสะสมแผนที่ ${player.pathEnergy}</p>` : ""}
    ${player.cargo ? `<p>บรรทุกสินค้าอยู่ · ขายในภูมิภาคอื่นเพื่อรับ 160 เหรียญ · สินค้าหายเมื่อพ่ายแพ้</p>` : ""}
    <p>${icon("crown")} ตราผู้ท้าชิง ${player.sigils ?? 1} · ล่ามอนสเตอร์ ${Math.min(3, player.monsterWins ?? 0)}/3 ครั้ง</p></div>`;
}

export function relicShopMarkup(player: Player) {
  return `<section class="relic-shop"><h3>เครื่องราง · สวมได้หนึ่งชิ้น</h3><p>ซื้อชิ้นใหม่จะเปลี่ยนชิ้นที่สวมอยู่ · ชิ้นละ ${RELIC_PRICE} เหรียญ</p>
    <div class="relic-options">${(Object.keys(RELICS) as Relic[]).map((id) => {
      const relic = RELICS[id];
      return `<button class="shop-item" data-cmd="buy-relic" data-relic="${id}"${player.relic === id || player.coins < RELIC_PRICE ? " disabled" : ""}>
        ${icon(relic.icon)}<span>${esc(relic.name)}<small>${esc(relic.description)}</small></span><b>${player.relic === id ? "สวมอยู่" : `${RELIC_PRICE} ◉`}</b></button>`;
    }).join("")}</div></section>`;
}

export function bossContributionMarkup(game: Game) {
  const entries = game.players.filter((p) => (Object.hasOwn(game.bossDamage ?? {}, p.id) ? game.bossDamage![p.id] : 0) > 0);
  return `<section class="boss-contributions"><h3>ผลงานต่อราชามังกร</h3><p>ทำดาเมจจริง 1 หน่วย รับทันที 1 เหรียญ · ผู้โค่นบอสชนะ</p>${entries.length
    ? entries.map((p) => `<div><strong>${esc(p.name)}</strong><span>${game.bossDamage![p.id]} ดาเมจ</span></div>`).join("")
    : '<p>ยังไม่มีผู้ท้าชิงทำดาเมจ</p>'}</section>`;
}

export function selectedPathOption(player: Player, selected?: PathOption): PathOption | undefined {
  const options = pathOptions(player);
  return options.some(option => option.value === selected) ? selected : options[0]?.value;
}
export function pathOptionsMarkup(player: Player, selected: PathOption | undefined, locked: boolean) {
  const options = pathOptions(player);
  if (!options.length) return "";
  const value = selectedPathOption(player, selected);
  return `<label class="path-combat-options">ตั้งค่าความสามารถสายพัฒนา<select id="path-combat-option" data-path-option${locked ? " disabled" : ""}>${options.map(option => `<option value="${option.value}"${option.value === value ? " selected" : ""}>${esc(option.label)}</option>`).join("")}</select><small>${player.job === "paladin" && player.jobPath === 1 ? "คำสัตย์ถูกกำหนดเมื่อใช้สกิลแรกครั้งแรก และคงอยู่ตลอดการต่อสู้นี้ · เปลี่ยนตัวเลือกภายหลังไม่เปลี่ยนคำสัตย์" : "ใช้ตัวเลือกนี้กับคำสั่งที่กำลังจะยืนยัน · เปิดเผยหลังทั้งสองฝ่ายเลือกครบ"}</small></label>`;
}
export function pathTrainingSkill(player: Player, slot: SkillSlot, rankOverride?: number) {
  if (rankOverride === undefined) return pathSkillInfo(player,slot);
  const ranks: [number,number] = [...(player.skillRanks ?? [1,1])];
  ranks[slot] = rankOverride;
  return pathSkillInfo({...player,skillRanks:ranks},slot);
}
export function pathTileDetailsMarkup(game: Game, node: number) {
  const ward = game.towns[node]?.ward ?? 0;
  const sites = pathTileMarkup(game,node);
  return sites || ward ? `<section class="path-tile-details">${sites}${ward ? `<p>เกราะเมือง ${ward} HP · ต้องตีเกราะก่อนยึดเมือง</p>` : ""}</section>` : "";
}
