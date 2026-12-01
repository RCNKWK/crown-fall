import { MAP, routeOptions, TOWN_LANDMARKS } from "../../shared/map.ts";
import { REGIONS, regionAt, routeAmbush, INNER_ROAD_DAMAGE } from "../../shared/regions.ts";
import { forecastDescription } from "../../shared/world-events.ts";
import { TOWN_SERVICES, townServiceOptions } from "../../shared/town-services.ts";
import { pveOpponent } from "../../shared/encounters.ts";
import { COLORS, type Game, type Player } from "../../shared/types.ts";
import { routeDanger } from "./gameplay.ts";
import { escapeHtml as esc, icon } from "./ui.ts";
export function regionMarkup(game: Game, player: Player, node: number) {
  const region = regionAt(node);
  const tile = MAP[node];
  const forest = tile.kind === "forest" ? pveOpponent(game, "monster", node) : undefined;
  return `<div class="region-context" style="--region:${region.color}"><strong>${esc(region.name)}</strong><span>${esc(region.role)}</span>
 <small>${forest ? `${esc(forest.name)} · ATK ${forest.attack} · DEF ${forest.defense} · ชนะ ${forest.coins} เหรียญ + ${forest.xp} XP` : esc(region.detail)}</small>
 ${tile.district === 0 ? `<small>พิทักษ์ป่าสน ${Math.min(3, player.woodlandWins ?? 0)}/3 ครั้ง${(player.woodlandWins ?? 0) >= 3 ? " · รับรางวัลแล้ว" : " · รางวัลเครื่องราง"}</small>` : ""}
 ${tile.district === 2 && forest ? '<small class="region-risk">ถูกโจมตีโดยตรงจะติดชะลอ 1 ก้าวเทิร์นถัดไป</small>' : ""}</div>`;
}
export function routeChoiceMarkup(game: Game, player: Player, node: number, selected: number) {
  const paths = routeOptions(player.pos, node, game.dice);
  return `<section class="route-options" aria-label="เลือกเส้นทางเดิน">${paths.map((path, index) => {
    const ambush = routeAmbush(player.pos, path);
    const trap = routeDanger(game, player, path);
    return `<button class="route-option${ambush ? " dangerous" : ""}" data-cmd="move-route" data-route="${index}" aria-pressed="${selected === index}">
  <strong>${icon(ambush ? "fang" : "leaf")}${ambush ? `สะพานอสูร · เสียสูงสุด ${INNER_ROAD_DAMAGE} HP` : 'ทางหลวงวงนอก · ไม่มีด่านอสูร'}</strong>
  <span>${path.map(id => `#${id + 1}`).join(" › ")}</span>${trap ? `<small>${esc(trap)}</small>` : ""}</button>`;
  }).join("")}<p>ด่านอสูรคิดครั้งเดียวต่อการเดิน · เหลืออย่างน้อย 1 HP · ใช้บริการเมือง ร้านและศาลาเมื่อหยุดลงช่อง</p></section>`;
}
export function forecastMarkup(game: Game, player: Player) {
  const forecast = player.forecast;
  return forecast ? `<article class="forecast-card"><h3>${icon("star")} พยากรณ์รอบ ${forecast.round}${forecast.round < game.round ? " · บันทึกที่ผ่านมา" : ""}</h3>
 <p>${esc(forecastDescription(game, forecast))}</p><small>ข้อมูลส่วนตัวจากหอดูดาว</small></article>` : "";
}
export function regionalGuide(game: Game, player: Player) {
  return `<div class="regional-guide"><h2 tabindex="-1" autofocus>${icon("map")} คู่มือเกาะอรุณ</h2><p>เลือกพื้นที่ให้ตรงกับแผนของคุณ · เจ้าของเมืองใช้บริการลด 50%</p>
 ${forecastMarkup(game, player)}<div class="region-grid">${REGIONS.map((region, district) => `<article class="region-card" style="--region:${region.color}">
 <h3>${esc(region.name)}</h3><strong>${esc(region.role)}</strong><p>${esc(region.detail)}</p>
 <small>มอนสเตอร์ป่า · ${region.coins} เหรียญ + ${region.xp} XP${district === 0 ? ` · พิทักษ์ป่าสน ${Math.min(3, player.woodlandWins ?? 0)}/3 ครั้ง` : ""}</small>
 <ul>${MAP.filter(tile => tile.kind === "town" && tile.district === district).map(tile => {
    const options = townServiceOptions(game, player, tile.id);
    const town = game.towns[tile.id];
    const owner = game.players.find(p => p.id === town?.owner);
    const status = game.cityBoss?.node === tile.id ? "ถูกบุก · ปราบบอสเพื่อเปิดบริการ" : owner ? `Lv.${town!.level} · เจ้าของ ${owner.name}` : "ยึดเมืองเพื่อเปิดบริการ";
    return `<li><b>ช่อง ${tile.id + 1} · ${esc(tile.name)}</b><span>${esc(TOWN_LANDMARKS[tile.id])} · ${esc(TOWN_SERVICES[tile.id]!.name)}</span><small>${esc(status)}</small>
  <button class="secondary" data-cmd="inspect-tile" data-node="${tile.id}">ดูเมือง</button>${options.map(option => `<small>${esc(option.title)} · ${option.total} เหรียญ${option.disabled ? ` · ${esc(option.disabled)}` : ""}</small>`).join("")}</li>`;
  }).join("")}</ul></article>`).join("")}</div>
 <details class="map-tile-index"><summary>ดูรายละเอียดทุกช่อง</summary><div class="choice-row">${MAP.map(tile=>`<button class="secondary" data-cmd="inspect-tile" data-node="${tile.id}">ช่อง ${tile.id+1} · ${esc(tile.name)}</button>`).join("")}</div></details><section class="map-key"><h3>อ่านกระดาน</h3><p>หมู่บ้าน Lv.1 · กำแพง Lv.2 · หอคอย Lv.3 · ควันและซากหมายถึงบอสบุก</p>
 <p>เสาธงและตราเรขาคณิตใช้สีเจ้าของ ป้ายเมืองระบุชื่อและระดับ ผู้พิทักษ์และมอนสเตอร์เก็บ HP ที่เหลือไว้</p>
 <div>${game.players.map((p, index) => `<span style="--hero:${COLORS[index]}">● ${index + 1} ${esc(p.name)}</span>`).join("")}</div>
 <p>สะพานกลางมีเสาอสูรสีส้ม · เสียสูงสุด ${INNER_ROAD_DAMAGE} HP เมื่อผ่าน เลือกเส้นและดูความเสี่ยงก่อนยืนยัน</p></section></div>`;
}
