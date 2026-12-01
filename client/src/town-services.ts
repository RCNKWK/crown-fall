import { TOWN_SERVICES, townServiceOptions } from "../../shared/town-services.ts";
import type { Game, Player } from "../../shared/types.ts";
import { escapeHtml as esc, icon } from "./ui.ts";

export function townServicePreview(game: Game, player: Player, node: number) {
  const town = TOWN_SERVICES[node];
  if (!town) return "";
  if (game.cityBoss?.node === node) return `${town.name} · ปราบบอสเพื่อเปิดบริการอีกครั้ง`;
  if (!game.towns[node]) return `${town.name} · ${town.detail} · ยึดเมืองเพื่อเปิดบริการ`;
  const options = townServiceOptions(game, player, node);
  return options.map((option) =>
    `${option.title} ${option.total} เหรียญ${option.toll ? " รวมค่าผ่านทาง" : " ราคาสำหรับเจ้าของ"}${option.disabled ? ` (${option.disabled})` : ""}`,
  ).join(" / ");
}

export function townServiceMarkup(game: Game, player: Player) {
  const town = TOWN_SERVICES[player.pos];
  if (!town) return "";
  const options = townServiceOptions(game, player);
  const own = game.towns[player.pos]?.owner === player.id;
  const locked = game.cityBoss?.node === player.pos
    ? "ปราบบอสเพื่อเปิดบริการอีกครั้ง"
    : "ยึดเมืองเพื่อเปิดบริการ · เจ้าของได้รับส่วนลด 50%";
  const cards = options.map((option) => `<button type="button" class="town-service-card" data-cmd="town-service"
    data-service="${esc(option.service)}"${option.target === undefined ? "" : ` data-target="${option.target}"`}${option.disabled ? " disabled" : ""}>
    <span class="town-service-symbol">${icon(option.icon)}</span>
    <span class="town-service-copy"><strong>${esc(option.title)}</strong><small>${esc(option.detail)}</small>
    <span class="town-service-fee">ค่าบริการ ${option.cost}${option.toll ? ` + ค่าผ่านทาง ${option.toll}` : " เหรียญ"}</span>
    ${option.disabled ? `<span class="town-service-unavailable">${esc(option.disabled)}</span>` : ""}</span>
    <span class="town-service-price"><b>${option.total.toLocaleString()}</b><small>เหรียญ</small>${option.disabled ? "" : icon("arrow")}</span>
  </button>`).join("");
  return `<section class="town-services" aria-label="บริการประจำเมือง">
    <div class="town-service-heading"><span>${icon(town.icon)} ${esc(town.name)}</span>
    ${options.length ? `<small>${own ? "ส่วนลดเจ้าของเมือง 50%" : "ยอดรวมค่าผ่านทางแล้ว"}</small>` : ""}</div>
    ${options.length ? `<div class="town-service-options">${cards}</div>` : `<p class="town-service-locked">${esc(locked)}</p>`}
    </section>`;
}
