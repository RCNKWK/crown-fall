import type { Game, Player } from "./types.ts";
import { RELIC_PRICE, ENCHANTMENT_PRICE } from "./gear.ts";
export const townValue = (level: number) => 300 * level;
export function wealth(g: Game, p: Player) {
  return (p.coins +
    Object.values(g.towns)
      .filter((t) => t.owner === p.id)
      .reduce((a, t) => a + townValue(t.level), 0) +
    (p.weapon * (p.weapon + 1) + p.armor * (p.armor + 1)) * 90 +
    p.crowns * 500 + (p.relic ? RELIC_PRICE : 0) +
    (Number(!!p.weaponEffect) + Number(!!p.armorEffect)) * ENCHANTMENT_PRICE);
}
