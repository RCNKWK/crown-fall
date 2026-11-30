import { JOBS, type Game, type Seat, type Job } from "./types.ts";
export interface LobbySeat extends Omit<Seat, "job"> {
  job?: Job;
  avatar?: string;
  ready: boolean;
  online: boolean;
}
export interface RoomView {
  code: string;
  host: string;
  seats: LobbySeat[];
  game?: Game;
  duelLocked?: string[];
  platform: boolean;
  waitingUntil?: number;
  delivery?: string;
}
export type ServerMessage =
  | { type: "welcome"; id: string; token: string; code: string }
  | { type: "snapshot"; room: RoomView; now: number }
  | { type: "error"; message: string }
  | { type: "replaced" };
export const validJob = (v: unknown): v is Job =>
  typeof v === "string" && Object.hasOwn(JOBS, v);
