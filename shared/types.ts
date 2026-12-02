export type Job = keyof typeof JOBS;
export type Relic = "vampiric" | "guardian" | "wayfarer";
export type Item = "potion" | "dice" | "curse" | "trap" | "seal" | "heist" | "ward" | "dispel";
export interface WorldForecast {
  round:number;
  type:"calm"|"invasion"|"theft";
  node?:number;
  target?:string;
}
export interface SecretQuest {
  id: "conquer" | "hunter" | "duelist";
  districts: number[];
  species: OpponentArt[];
  duelWins: number;
  completed?: boolean;
}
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
  townWard?: boolean;
  jobPath?: 0 | 1;
  pathEnergy?: number;
  cargo?: { district: number; value: number };
  pathTarget?: string;
  ambushMark?: { target: string; expiresRound: number };
  relic?: Relic;
  weaponEffect?: "leech" | "piercing";
  armorEffect?: "thorns" | "warding";
  sigils?: number;
  monsterWins?: number;
  woodlandWins?: number;
  forecast?: WorldForecast;
  observatoryRound?: number;
  secretQuest?: SecretQuest;
  bonusSkillPoints?: number;
  prankShield?: boolean;
  comebackContract?: {kind:"bounty" | "hunt";target?:string;node?:number;expiresRound:number;completed?:boolean};
  comebackClaimed?: boolean;
}
export type Phase =
  | "roll"
  | "move"
  | "encounter"
  | "treasure"
  | "combat"
  | "shop"
  | "town"
  | "end"
  | "finished";
export type FightChoice = "attack" | "guard" | "skill" | "break";
export type FateId = "vault" | "caravan" | "shrine";
export type SkillSlot = 0 | 1;
export type PathOption = "attack" | "guard" | "skill" | "break" | "toxin" | "wither" | "release" | "bank" | "reload" | "mercy" | "wrath";
export type PathWorldCommand = "fortify" | "trap" | "ambush" | "loadCargo" | "sellCargo" | "buildShrine" | "plantGrove" | "useSite" | "claimSite" | "harvest" | "mark" | "destroySite";
export interface PathSite {
  node: number;
  owner: string;
  kind: "shrine" | "grove";
  charges: number;
  expiresRound: number;
}
export interface BattleChoice {
  type: FightChoice;
  skill?: SkillSlot;
  option?: PathOption;
}
export type OpponentArt = "slime" | "wolf" | "golem" | "guardian" | "dragon";
export type PveKind = "monster" | "town" | "boss" | "cityBoss";
export interface WoundedOpponent {
  reward?: { coins: number; xp: number };
  kind: PveKind;
  name: string;
  art?: OpponentArt;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
}
export interface BattleIntent {
  stance?: "guard" | "break";
  effect?: "burn" | "cleanse";
  label: string;
  bonus: number;
}
export interface DamageStatus {
  turns: number;
  potency: number;
  stacks?: number;
  formula?: "toxin" | "wither";
}
export interface JobCombatState {
  resolve?: number;
  fury?: number;
  conviction?: number;
  vow?: number;
  faith?: number;
  salvation?: boolean;
  salvationUsed?: boolean;
  combo?: number;
  previous?: FightChoice;
  form?: "bear" | "wolf";
  ammo?: number;
  aim?: number;
  aimBonus?: number;
  burn?: DamageStatus;
  poison?: DamageStatus;
  snare?: DamageStatus;
  chill?: number;
  curse?: number;
  recovery?: [number, number];
  runes?: number;
  lastElement?: SkillSlot;
  echo?: { damage: number; turns: number };
  frenzy?: number;
  bleed?: number;
  judgment?: FightChoice;
  oath?: "mercy" | "wrath";
  oathRounds?: number;
  cloak?: boolean;
  sequence?: FightChoice[];
  purity?: number;
  nature?: number;
  growth?: number;
  hex?: { forbidden: FightChoice; turns: number; potency: number };
  pact?: boolean;
  demonIntent?: "attack" | "guard";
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
  townWard?: boolean;
  choices: Record<string, BattleChoice>;
  prepared?: Record<string, boolean>;
  jobStates?: Record<string, JobCombatState>;
  enemyJobState?: JobCombatState;
  deadline: number;
  pauseStartedAt?: number;
  segmentExchanges?: number;
  reward?: { coins: number; xp: number };
}
export interface PendingBattle {
  player: string;
  node: number;
  battle: Battle;
  townOwner?: string;
  wounded: boolean;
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
  healing?: number;
  reflectedDamage?: number;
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
  towns: Record<number, { owner: string; level: number; ward?: number }>;
  battle?: Battle;
  pendingBattles?: PendingBattle[];
  lastExchange?: CombatExchange;
  lastLandingEvent?: { node: number; name: string; detail: string; kind?: "fate" };
  treasureSpin?: { index: number; startedAt: number; endsAt: number };
  treasureResult?: { index: number; detail: string };
  log: string[];
  usedItem: boolean;
  usedPathAction?: boolean;
  pathSites?: PathSite[];
  wounded: Partial<Record<number, WoundedOpponent>>;
  bossWinner?: string;
  bossDamage?: Record<string, number>;
  cityBoss?: { node: number; level: number };
  lastWorldEvent?: { round: number; type: "invasion" | "theft"; message: string };
  traps?: {node:number; by:string; expiresRound:number; ambush?: boolean}[];
  shopSeals?: {node:number; by:string; expiresRound:number}[];
  incomeHeists?: {victim:string; thief:string}[];
  lastSabotageEvent?: {serial:number; actor:string; target?:string; node?:number; message:string};
  lastMove?: {player:string;start:number;path:number[];revision:number};
  worldForecast?: WorldForecast;
  revision: number;
  lastEvent: string;
}
export type Action =
  | { type: "roll" }
  | { type: "move"; node: number; path?: number[] }
  | { type: "fight"; choice: FightChoice; skill?: SkillSlot; exchange?: number; option?: PathOption }
  | { type: "pathAction"; command: PathWorldCommand; node?: number; target?: string }
  | { type: "retreat" }
  | { type: "openTreasure" }
  | { type: "challenge"; target?: string }
  | { type: "pay" }
  | { type: "buyEnchantment"; slot:"weapon" | "armor"; effect:string }
  | { type: "buyRelic"; relic: Relic }
  | { type: "buy"; item: Item | "weapon" | "armor" }
  | { type: "upgrade" }
  | { type: "townService"; service: string; target?: number }
  | { type: "acceptContract"; kind:"bounty" | "hunt" }
  | { type: "choosePath"; path: 0 | 1 }
  | { type: "upgradeSkill"; skill: SkillSlot }
  | { type: "end" }
  | { type: "item"; item: Item; target?: string; value?: number; node?:number };
export const JOBS = {
  knight: {
    name: "อัศวิน",
    hp: 100,
    attack: 19,
    defense: 7,
    description: "ป้องกันสะสมพลังโล่ · สวนกลับหรือสะท้อนแรงปะทะ",
  },
  mage: {
    name: "นักเวท",
    hp: 78,
    attack: 23,
    defense: 3,
    description: "ไฟต่อกับน้ำแข็ง · ระเบิดไอน้ำและแช่เย็นศัตรู",
  },
  ranger: {
    name: "นักเดินทาง",
    hp: 88,
    attack: 20,
    defense: 5,
    description: "วางบ่วงแล้วซุ่มยิง · รายได้เมือง +20%",
  },
  berserker: {
    name: "นักรบคลั่ง", hp: 101, attack: 24, defense: 2,
    description: "สละเลือดปลุกคลั่ง · ระบายความเดือดเพื่อฟื้นตัว",
  },
  paladin: {
    name: "พาลาดิน", hp: 104, attack: 16, defense: 9,
    description: "รักษาคำสัตย์ด้วยการตั้งรับ · สะสมพลังพิพากษา",
  },
  assassin: {
    name: "นักลอบสังหาร", hp: 76, attack: 22, defense: 4,
    description: "สะสมพิษสามชั้น · เลือกจังหวะปิดบัญชี",
  },
  monk: {
    name: "นักสู้หมัด", hp: 92, attack: 19, defense: 6,
    description: "สลับโจมตีและตั้งรับ · ต่อคอมโบหมัดปิดกระบวน",
  },
  cleric: {
    name: "นักบวช", hp: 87, attack: 16, defense: 6,
    description: "สะสมศรัทธา · ชำระสถานะและพรช่วยรอดตาย",
  },
  druid: {
    name: "ดรูอิด", hp: 94, attack: 18, defense: 5,
    description: "แปลงร่างหมีรับแรงปะทะ · หมาป่าจู่โจมดูดเลือด",
  },
  gunslinger: {
    name: "มือปืน", hp: 80, attack: 22, defense: 4,
    description: "บริหารกระสุนสามนัด · เล็ง ยิง และรีโหลด",
  },
  warlock: {
    name: "จอมเวทมืด", hp: 85, attack: 21, defense: 4,
    description: "สังเวยเลือดสะสมคำสาป · ระเบิดตราดูดวิญญาณ",
  },
};
export const JOB_IDS = Object.keys(JOBS) as Job[];
export const COLORS = [
  "#f3c767",
  "#7bb9ff",
  "#ee91b6",
  "#a0daa2",
  "#bd9df0",
  "#ff9970",
];
export const ITEMS = {
  trap: {name:"กับดักทางแยก",price:100,description:"คู่แข่งเดินผ่านเสีย HP สูงสุด 25 และช้าลง 1 · อายุ 2 รอบ"},
  seal: {name:"ตราปิดร้าน",price:100,description:"ปิดร้านให้คู่แข่งคนถัดไปหนึ่งครั้ง · อายุ 2 รอบ"},
  heist: {name:"ใบสั่งฉกรายได้",price:120,description:"ฉกรายได้เมืองรอบถัดไป 50% สูงสุด 100"},
  ward: {name:"โล่กันแกล้ง",price:90,description:"ป้องกันกับดัก คำสาป ใบสั่งฉกรายได้ หรือตราปิดร้านหนึ่งครั้ง"},
  dispel: {name:"คัมภีร์ล้างกล",price:70,description:"ล้างกับดัก/ตราปิดร้านหนึ่งช่อง หรือคำสาปและใบสั่งฉกรายได้ของตัวเอง"},
  potion: { name: "ยาฟื้นพลัง", price: 80, description: "ฟื้นพลังชีวิต 50" },
  dice: { name: "ลูกเต๋าชะตา", price: 130, description: "เลือกจำนวนก้าว 1–6" },
  curse: { name: "คำสาปชะลอ", price: 110, description: "ลดก้าวคู่แข่ง 2 ในตาถัดไป" },
};
export const TURN_MS = 120000;
export const MATCH_MS = 55 * 60000;
export const MAX_PLAYER_LEVEL = 5;
