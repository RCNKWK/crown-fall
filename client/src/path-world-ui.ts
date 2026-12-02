import { pathActionOptions } from "../../shared/path-world.ts";
import type { Game, Player } from "../../shared/types.ts";
const escape = (text: unknown) => String(text).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));
export function pathWorldMarkup(g: Game, p: Player): string {
  const options = pathActionOptions(g, p);
  if (!options.length)
    return "";
  return `<section class="path-world"><h3>ความสามารถแผนที่</h3>${options.map(o => `<div><button data-cmd="path-action" data-action="${escape(o.command)}"${o.node === undefined ? "" : ` data-node="${o.node}"`}${o.target === undefined ? "" : ` data-target="${escape(o.target)}"`}${o.disabled ? " disabled" : ""}>${escape(o.label)}</button><small>${escape(o.detail)}${o.disabled ? ` · ${escape(o.disabled)}` : ""}</small></div>`).join("")}</section>`;
}
export function pathTileMarkup(g: Game, node: number): string {
  return (g.pathSites ?? []).filter(s => s.node === node && s.charges > 0 && s.expiresRound > g.round).map(s => {
    const owner = g.players.find(p => p.id === s.owner);
    if (!owner)
      return "";
    return `<span class="path-site">${s.kind === "shrine" ? "ศาลศรัทธา" : "พงไพร"} · ${escape(owner.name)} · เหลือ ${escape(s.charges)} ครั้ง · หมดรอบ ${escape(s.expiresRound)}</span>`;
  }).join("");
}
