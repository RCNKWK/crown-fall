export type Job = "knight" | "mage" | "ranger";
export type Item = "potion" | "dice" | "curse";
export interface Seat {
  id: string;
  name: string;
  job: Job;
  bot: boolean;
}
export interface Player extends Seat {
  pos: number;
  hp: number;
  level: number;
  xp: number;
  coins: number;
  weapon: number;
  armor: number;
  items: Item[];
  crowns: number;
  slow: number;
  cooldown: number;
  recoveryTurns?: number;
  skillRanks?: [number, number];
}
export type Phase =
  | "roll"
  | "move"
  | "encounter"
  | "fate"
  | "treasure"
  | "combat"
  | "shop"
  | "town"
  | "end"
  | "finished";
export type FightChoice = "attack" | "guard" | "skill";
export type FateId = "vault" | "caravan" | "shrine";
export type FateChoice = "safe" | "bold";
export type SkillSlot = 0 | 1;
export interface BattleChoice {
  type: FightChoice;
  skill?: SkillSlot;
}
export type OpponentArt = "slime" | "wolf" | "golem" | "guardian" | "dragon";
export type PveKind = "monster" | "town" | "boss" | "cityBoss";
export interface WoundedOpponent {
  kind: PveKind;
  name: string;
  art?: OpponentArt;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
}
export interface BattleIntent {
  label: string;
  bonus: number;
}
export interface Battle {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  exchange: number;
  kind: PveKind | "pvp";
  target?: string;
  art?: OpponentArt;
  intent?: BattleIntent;
  choices: Record<string, BattleChoice>;
  deadline: number;
}
export interface CombatFighter {
  id?: string;
  name: string;
  job?: Job;
  choice?: FightChoice;
  skillName?: string;
  hpBefore: number;
  hpAfter: number;
  maxHp: number;
  damage: number;
}
export interface CombatExchange {
  revision: number;
  node: number;
  kind: Battle["kind"];
  art?: OpponentArt;
  attacker: CombatFighter;
  defender: CombatFighter;
  result?: string;
}
export interface Game {
  players: Player[];
  turn: number;
  round: number;
  phase: Phase;
  startedAt: number;
  endedAt?: number;
  deadline: number;
  turnEnds: number;
  dice: number;
  destinations: number[];
  towns: Record<number, { owner: string; level: number }>;
  battle?: Battle;
  lastExchange?: CombatExchange;
  lastLandingEvent?: { node: number; name: string; detail: string };
  pendingFate?: FateId;
  treasureSpin?: { index: number; startedAt: number; endsAt: number };
  treasureResult?: { index: number; detail: string };
  log: string[];
  usedItem: boolean;
  wounded: Partial<Record<number, WoundedOpponent>>;
  bossWinner?: string;
  cityBoss?: { node: number; level: number };
  lastWorldEvent?: { round: number; type: "invasion" | "theft"; message: string };
  revision: number;
  lastEvent: string;
}
export type Action =
  | { type: "roll" }
  | { type: "move"; node: number }
  | { type: "fight"; choice: FightChoice; skill?: SkillSlot; exchange?: number }
  | { type: "retreat" }
  | { type: "fate"; choice: FateChoice }
  | { type: "openTreasure" }
  | { type: "challenge"; target?: string }
  | { type: "pay" }
  | { type: "buy"; item: Item | "weapon" | "armor" }
  | { type: "upgrade" }
  | { type: "upgradeSkill"; skill: SkillSlot }
  | { type: "end" }
  | { type: "item"; item: Item; target?: string; value?: number };
export const JOBS = {
  knight: {
    name: "อัศวิน",
    hp: 100,
    attack: 19,
    defense: 7,
    description: "พลังชีวิตสูง · เจาะเกราะและลดดาเมจ",
  },
  mage: {
    name: "นักเวท",
    hp: 78,
    attack: 23,
    defense: 3,
    description: "เวทแรง · ฟื้นพลังชีวิตด้วยสกิล",
  },
  ranger: {
    name: "นักเดินทาง",
    hp: 88,
    attack: 20,
    defense: 5,
    description: "รายได้เมือง +20% · ยิงฝ่าการป้องกัน",
  },
};
export const COLORS = [
  "#f3c767",
  "#7bb9ff",
  "#ee91b6",
  "#a0daa2",
  "#bd9df0",
  "#ff9970",
];
export const ITEMS = {
  potion: { name: "ยาฟื้นพลัง", price: 80, description: "ฟื้นพลังชีวิต 50" },
  dice: { name: "ลูกเต๋าชะตา", price: 130, description: "เลือกจำนวนก้าว 1–6" },
  curse: { name: "คำสาปชะลอ", price: 110, description: "ลดก้าวคู่แข่ง 2 ในตาถัดไป" },
};
export const TURN_MS = 35000;
export const MATCH_MS = 55 * 60000;
