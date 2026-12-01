import type { Game } from "../../shared/types.ts";
export const escapeHtml = (s: unknown) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const canAct = (g: Game, id: string) =>
  g.phase !== "finished" &&
  (g.players[g.turn].id === id || g.battle?.target === id);
export const recoveryText = (turns: number) =>
  turns === 0 ? "ฟื้นในเทิร์นหน้า" : `พักอีก ${turns} เทิร์น`;
export const formatTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
export const icon = (name: string) => {
  const paths: Record<string, string> = {
    map:"m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16",
    anchor: "M12 8V3m-2 2a2 2 0 1 0 4 0 2 2 0 0 0-4 0M4 12v3a8 8 0 0 0 16 0v-3M2 14l2-2 2 2m12 0 2-2 2 2M12 8v15M8 10h8",
    crown: "M3 7l5 4 4-8 4 8 5-4-3 12H6L3 7zm4 15h10",
    coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5v8m-3-6h5m-4 4h5",
    sword: "m5 19 14-14 1-3-3 1L3 17m0-4 8 8m-8 0 3-3",
    fang: "M3 6c4 3 14 3 18 0l-3 11-4-6h-4l-4 6L3 6Z",
    shield: "M12 3 3 6v6c0 5 9 9 9 9s9-4 9-9V6L12 3Z",
    dice: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4h.01M17 7h.01M12 12h.01M7 17h.01M17 17h.01",
    town: "m2 11 10-8 10 8M5 9v12h14V9M9 21v-7h6v7",
    heart: "M20 5c-4-4-8 1-8 1S8 1 4 5c-5 5 8 15 8 15S25 10 20 5Z",
    star: "m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1 3-7Z",
    sound: "m3 9 5 0 5-5v16l-5-5H3V9zm14-2c4 3 4 7 0 10",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    users:
      "M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-6 9v-3c0-5 12-5 12 0v3m3-16c6 0 6 8 0 8m1 3c4 0 4 3 4 5",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v6l4 2",
    leaf: "M20 3C6 1 1 9 6 16s17 2 14-13ZM4 21 16 8",
    bag: "M6 8h12l3 13H3L6 8zm2 0V6a4 4 0 0 1 8 0v2",
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ? `<path d="${paths[name]}"/>` : '<circle cx="12" cy="12" r="8"/>'}</svg>`;
};
