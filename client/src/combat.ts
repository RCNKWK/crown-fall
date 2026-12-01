import type { CombatExchange, CombatFighter, Job, OpponentArt } from "../../shared/types.ts";
import {skillEffectMarkup} from "./boss-combat-ui.ts";
import { escapeHtml as esc, icon } from "./ui.ts";

export function foeIcon(kind: CombatExchange["kind"]) {
  if (kind === "boss") return "crown";
  if (kind === "town") return "shield";
  return kind === "monster" ? "fang" : "sword";
}
export function combatPortrait(art: Job | OpponentArt | undefined, fallback: string) {
  return art
    ? `<span aria-hidden="true" class="combat-art art-${art}"></span>`
    : `<span aria-hidden="true" class="combat-art">${icon(fallback)}</span>`;
}

export class CombatStage {
  private frame = 0;
  private timer = 0;

  constructor(
    private element: HTMLElement,
    private anchor: (node: number) => { x: number; y: number } | undefined,
  ) {}

  show(exchange: CombatExchange, reduced: boolean) {
    this.clear();
    const { attacker, defender, kind, result, node } = exchange;
    const actor = (fighter: CombatFighter, role: string, glyph: string) => {
      const guarded = fighter.choice === "guard";
      const received = fighter.damage + (fighter.reflectedDamage ?? 0);
      const damage = received ? `<b class="hit-number">−${received}</b>` : "";
      const effect = guarded ? icon("shield") : fighter.choice === "break" ? icon("sword") : "";
      const before = fighter.hpBefore / fighter.maxHp * 100;
      const after = fighter.hpAfter / fighter.maxHp * 100;
      const art = fighter.job ?? (role === "clash-right" ? exchange.art : undefined);
      return `<div class="clash-actor ${role} ${fighter.choice ?? ""}" title="${esc(fighter.name)}">${skillEffectMarkup(fighter)}<div class="clash-medallion">${combatPortrait(art, glyph)}</div><div class="health clash-health"><i class="hp-shift" style="width:${after}%;--from-hp:${before}%"></i></div>${effect ? `<span class="clash-effect">${effect}</span>` : ""}${damage}${fighter.healing ? `<span class="clash-healing">+${fighter.healing} HP</span>` : ""}${fighter.reflectedDamage ? `<span class="clash-reflected">สะท้อน −${fighter.reflectedDamage}</span>` : ""}${fighter.skillName ? `<span class="clash-skill-name">${esc(fighter.skillName)}</span>` : ""}</div>`;
    };
    this.element.classList.toggle("still", reduced);
    const spark = attacker.choice !== "guard" || defender.choice !== "guard"
      ? `<span class="clash-spark">${icon("star")}</span>`
      : "";
    this.element.innerHTML =
      `<div class="clash-pair">${actor(attacker, "clash-left", "sword")}${spark}${actor(defender, "clash-right", foeIcon(kind))}</div>${result ? `<strong class="clash-result">${esc(result)}</strong>` : ""}`;
    this.element.hidden = false;
    const position = () => {
      const point = this.anchor(node);
      this.element.style.setProperty("--clash-x", point ? `${point.x}px` : "50vw");
      this.element.style.setProperty("--clash-y", point ? `${point.y}px` : "38dvh");
      this.frame = requestAnimationFrame(position);
    };
    position();
    this.timer = window.setTimeout(() => this.clear(), result ? 2600 : attacker.choice === "skill" || defender.choice === "skill" ? 2300 : 1050);
  }

  reduce(reduced: boolean) {
    this.element.classList.toggle("still", reduced);
  }

  clear() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.element.hidden = true;
  }
}
