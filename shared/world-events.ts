import { MAP } from "./map.ts";
import { log } from "./events.ts";
import type { Game, WorldForecast } from "./types.ts";
const cities = MAP.filter(node => node.kind === "town");
const pick = <T>(values: T[], rng: () => number) => values[Math.min(values.length - 1, Math.floor(rng() * values.length))];
export function planWorldEvent(game: Game, round: number, rng: () => number): WorldForecast {
  const roll = rng();
  if (round >= 4 && !game.cityBoss && roll < 0.15)
    return { round, type: "invasion", node: pick(cities, rng).id };
  if (roll >= 0.15 && roll < 0.27) {
    const targets = game.players.filter(p => p.coins > 0 && p.recoveryTurns === undefined);
    if (targets.length)
      return { round, type: "theft", target: pick(targets, rng).id };
  }
  return { round, type: "calm" };
}
export function resolveWorldEvent(game: Game, rng: () => number) {
  const plan = game.worldForecast?.round === game.round ? game.worldForecast : planWorldEvent(game, game.round, rng);
  delete game.worldForecast;
  if (plan.type === "invasion" && plan.node !== undefined && !game.cityBoss) {
    const town = game.towns[plan.node];
    const owner = game.players.find(p => p.id === town?.owner);
    game.cityBoss = { node: plan.node, level: town?.level ?? 1 };
    delete game.towns[plan.node];
    delete game.wounded[plan.node];
    game.pendingBattles = game.pendingBattles?.filter(saved => saved.node !== plan.node || saved.battle.kind === "pvp");
    const message = `โกเลมทมิฬบุก${MAP[plan.node].name} #${plan.node + 1}${owner ? ` · ${owner.name} เสียเมือง` : ""} · เมืองไม่มีเจ้าของ`;
    game.lastWorldEvent = { round: game.round, type: "invasion", message };
    log(game, message);
  }
  else if (plan.type === "theft") {
    const victim = game.players.find(p => p.id === plan.target && p.coins > 0 && p.recoveryTurns === undefined);
    if (!victim)
      return;
    const loss = Math.min(victim.coins, 55);
    victim.coins -= loss;
    const message = `โจรปล้น ${victim.name} · เสีย ${loss} เหรียญ`;
    game.lastWorldEvent = { round: game.round, type: "theft", message };
    log(game, message);
  }
}
export function forecastDescription(game: Game, forecast: WorldForecast) {
  if (forecast.type === "invasion")
    return `โกเลมทมิฬเล็ง${MAP[forecast.node!].name} ช่อง ${forecast.node! + 1} · จะบุกหากยังไม่มีบอสเมืองอยู่`;
  if (forecast.type === "theft")
    return `โจรเล็ง ${game.players.find(p => p.id === forecast.target)?.name ?? "คู่แข่ง"} สูงสุด 55 เหรียญ · เกิดเมื่อเป้าหมายยังเล่นอยู่`;
  return "ท้องฟ้าสงบ · รอบนี้ไม่มีโจรหรือบอสบุกเมือง";
}
