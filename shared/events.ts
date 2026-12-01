import type { Game } from "./types.ts";
export function log(g: Game, text: string) {
  g.lastEvent = text;
  g.log.push(text);
  g.log = g.log.slice(-40);
}
export function sabotageEvent(g: Game, actor: string, target: string | undefined, detail: string, node?: number) {
  const name = g.players.find(p => p.id === actor)?.name ?? "ผู้เล่น";
  const victim = g.players.find(p => p.id === target)?.name;
  const message = `${name}${victim ? ` → ${victim}` : ""} · ${detail}${node === undefined ? "" : ` · ช่อง ${node + 1}`}`;
  g.lastSabotageEvent = { serial: (g.lastSabotageEvent?.serial ?? 0) + 1, actor, target, node, message };
  log(g, message);
}
