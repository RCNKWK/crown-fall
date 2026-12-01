import { wealth } from "./economy.ts";
import type { Game, Player, SecretQuest, OpponentArt } from "./types.ts";
export const SECRET_QUESTS = {
  conquer: { name: "ผู้รวบรวมอาณาเขต", description: "ยึดเมืองใน 3 ภูมิภาคต่างกัน", reward: "240 เหรียญ + ตราผู้ท้าชิง 1" },
  hunter: { name: "นักล่าพันธุ์อสูร", description: "ปราบสไลม์ หมาป่า และโกเลมให้ครบ · โกเลมเมืองนับได้", reward: "100 เหรียญ + อาวุธ 1 ระดับ + แต้มสกิล 1 · อาวุธเต็มรับ 180 เหรียญแทน" },
  duelist: { name: "ผู้ท้าประลอง", description: "ชนะการดวลผู้เล่น 1 ครั้ง", reward: "220 เหรียญ + แต้มสกิล 1" },
} as const;
export function createSecretQuest(rng: () => number): SecretQuest {
  const ids = ["conquer", "hunter", "duelist"] as const;
  return { id: ids[Math.min(2, Math.floor(rng() * 3))], districts: [], species: [], duelWins: 0 };
}
export type QuestEvent = {
  kind: "capture";
  district: number;
} | {
  kind: "kill";
  art?: OpponentArt;
} | {
  kind: "duel";
  target: string;
} | {
  kind: "cityBoss";
  node: number;
};
export function progressSecretQuest(player: Player, event: QuestEvent): string | undefined {
  const quest = player.secretQuest;
  if (!quest || quest.completed)
    return;
  if (event.kind === "capture" && !quest.districts.includes(event.district))
    quest.districts.push(event.district);
  if (event.kind === "kill" && event.art && ["slime", "wolf", "golem"].includes(event.art) && !quest.species.includes(event.art))
    quest.species.push(event.art);
  if (event.kind === "duel")
    quest.duelWins++;
  const done = quest.id === "conquer" ? quest.districts.length >= 3 :
    quest.id === "hunter" ? quest.species.length >= 3 : quest.duelWins >= 1;
  if (!done)
    return;
  quest.completed = true;
  if (quest.id === "conquer") {
    player.coins += 240;
    player.sigils = (player.sigils ?? 0) + 1;
  }
  else {
    player.coins += quest.id === "hunter" ? 100 : 220;
    player.bonusSkillPoints = (player.bonusSkillPoints ?? 0) + 1;
    if (quest.id === "hunter") {
      if (player.weapon < 3)
        player.weapon++;
      else
        player.coins += 180;
    }
  }
  return `${player.name} บรรลุภารกิจลับ ${SECRET_QUESTS[quest.id].name} · ${SECRET_QUESTS[quest.id].reward}`;
}
export function questProgress(quest: SecretQuest) {
  return quest.id === "conquer" ? quest.districts.length : quest.id === "hunter" ? quest.species.length : quest.duelWins;
}
export function comebackOffer(game: Game, player: Player) {
  const leader = game.players.reduce((best, p) => wealth(game, p) > wealth(game, best) ? p : best);
  const gap = Math.max(0, wealth(game, leader) - wealth(game, player));
  const current = player.comebackContract;
  const disabled = player.comebackClaimed ? "รับรางวัลสัญญาในแมตช์นี้แล้ว" :
    current && !current.completed && current.expiresRound > game.round ? "มีสัญญาที่ยังไม่หมดอายุ" :
      game.round < 3 ? "เปิดรับตั้งแต่รอบ 3" : gap < 300 ? "ต้องมีทรัพย์สินตามหลังผู้นำอย่างน้อย 300" : undefined;
  return { leader, gap, disabled };
}
export function progressComeback(game: Game, player: Player, event: QuestEvent): string | undefined {
  const contract = player.comebackContract;
  if (!contract || contract.completed || player.comebackClaimed || contract.expiresRound <= game.round)
    return;
  const done = contract.kind === "bounty"
    ? event.kind === "duel" && event.target === contract.target
    : event.kind === "cityBoss" && event.node === contract.node;
  if (!done)
    return;
  contract.completed = true;
  player.comebackClaimed = true;
  const coins = contract.kind === "bounty" ? 300 : 350;
  player.coins += coins;
  if (contract.kind === "bounty")
    player.sigils = (player.sigils ?? 0) + 1;
  else
    player.bonusSkillPoints = (player.bonusSkillPoints ?? 0) + 1;
  return `${player.name} สำเร็จสัญญา${contract.kind === "bounty" ? "ค่าหัวผู้นำ" : "ล่าบอสเมือง"} · +${coins} เหรียญ · ${contract.kind === "bounty" ? "ตราผู้ท้าชิง 1" : "แต้มสกิล 1"}`;
}
