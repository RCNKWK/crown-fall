import type { Game } from "../shared/types.ts";
export function privateGameView(game: Game, viewer: string) {
  const copy = structuredClone(game);
  delete copy.worldForecast;
  for (const player of copy.players) {
    if (player.id !== viewer) {
      delete player.secretQuest;
      delete player.forecast;
    }
  }
  return copy;
}
