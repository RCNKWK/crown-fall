import { JOBS, type Player } from "./types.ts";

export const maxHp = (player: Player) =>
  JOBS[player.job].hp + (player.level - 1) * 14;
