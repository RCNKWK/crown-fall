import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import type { Game } from "../shared/types.ts";
import { rankings } from "../shared/rules.ts";
import type { Platform, PlatformIdentity } from "./rooms.ts";
interface Pending {
  id: string;
  body: unknown;
}
const SAVED = "บันทึกผลกับ NAKALITE แล้ว";
const REJECTED = "NAKALITE ปฏิเสธผล · ผู้ดูแลต้องตรวจสอบ";
interface Options {
  url: string;
  key: string;
  file: string;
  fetch?: typeof fetch;
}
export class NakaAdapter implements Platform {
  private serial: Promise<unknown> = Promise.resolve();
  private fetcher: typeof fetch;
  constructor(private options: Options) {
    this.fetcher = options.fetch ?? fetch;
  }
  private lock<T>(run: () => Promise<T>): Promise<T> {
    const work = this.serial.then(run);
    this.serial = work.catch(() => {});
    return work;
  }
  private async read(file = this.options.file): Promise<Pending[]> {
    try {
      const parsed: unknown = JSON.parse(await readFile(file, "utf8"));
      if (
        !Array.isArray(parsed) ||
        parsed.some((p) => !p || typeof p.id !== "string" || !p.body)
      )
        throw Error("Invalid result queue");
      return parsed as Pending[];
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
  }
  private async write(rows: Pending[], file = this.options.file) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
    await rename(file + ".tmp", file);
  }
  private call(path: string, body: unknown) {
    return this.fetcher(this.options.url.replace(/\/+$/, "") + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.options.key}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  }
  async identify(token: string): Promise<PlatformIdentity> {
    const r = await this.call("/internal/game-sessions/identify", { token });
    if (!r.ok)
      throw Error(
        r.status === 401
          ? "ลิงก์หมดอายุหรือ server key ไม่ถูกต้อง กรุณากลับ NAKALITE"
          : r.status === 409
            ? "แมตช์นี้จบแล้ว"
            : "ไม่สามารถตรวจสอบผู้เล่นกับ NAKALITE",
      );
    const data = ((await r.json()) as { data: PlatformIdentity }).data;
    if (
      typeof data?.player?.userId !== "string" || !data.player.userId ||
      typeof data.player.username !== "string" ||
      typeof data.session?.sessionId !== "string" || !data.session.sessionId ||
      !Array.isArray(data.session.roster) ||
      data.session.roster.length < 2 ||
      data.session.roster.length > 6 ||
      data.session.roster.some(
        (p) => !p || typeof p.userId !== "string" || !p.userId || typeof p.username !== "string",
      )
    )
      throw Error("ข้อมูลผู้เล่นจาก platform ไม่ถูกต้อง");
    return data;
  }
  async report(game: Game, sessionId: string): Promise<string> {
    return this.lock(async () => {
      const endedAt = game.endedAt ?? Date.now();
      const body = {
        players: rankings(game).map((p) => ({
          userId: p.id,
          rank: p.rank,
          score: p.wealth,
          xp: 0,
          ko: 0,
          revives: 0,
          hunts: 0,
          playtimeSec: Math.max(
            0,
            Math.min(86400, Math.round((endedAt - game.startedAt) / 1000)),
          ),
        })),
        startedAt: new Date(game.startedAt).toISOString(),
        endedAt: new Date(endedAt).toISOString(),
        mode: "classic",
        map: "aurora-isle",
      };
      const rows = await this.read();
      if (!rows.some((r) => r.id === sessionId))
        rows.push({ id: sessionId, body });
      await this.write(rows);
      const delivered = await this.flushUnlocked(sessionId);
      return delivered.get(sessionId) ?? "ผลอยู่ในคิว · จะส่งอีกครั้งอัตโนมัติ";
    });
  }
  async flush() {
    return this.lock(() => this.flushUnlocked());
  }
  private async flushUnlocked(sessionId?: string) {
    const rows = await this.read();
    const delivered = new Map<string, string>();
    for (const row of [...rows]) {
      if (sessionId !== undefined && row.id !== sessionId) continue;
      let r: Response;
      try {
        r = await this.call(
          `/internal/game-sessions/${encodeURIComponent(row.id)}/result`,
          row.body,
        );
        if (r.ok) {
          const ack = (await r.json()) as {
            status?: boolean;
            data?: { sessionId?: string; status?: string };
          } | null;
          if (ack?.status !== true || ack.data?.sessionId !== row.id ||
              ack.data.status !== "finished")
            continue;
        }
      } catch {
        continue;
      }
      if (r.ok) {
        rows.splice(
          rows.findIndex((x) => x.id === row.id),
          1,
        );
        await this.write(rows);
        delivered.set(row.id, SAVED);
      } else if (
        r.status !== 401 &&
        r.status !== 408 &&
        r.status !== 429 &&
        r.status < 500
      ) {
        const rejected = await this.read(this.options.file + ".rejected");
        rejected.push(row);
        await this.write(rejected, this.options.file + ".rejected");
        rows.splice(
          rows.findIndex((x) => x.id === row.id),
          1,
        );
        await this.write(rows);
        delivered.set(row.id, REJECTED);
        console.error(
          `[crownfall] result rejected with HTTP ${r.status}; saved for operator inspection`,
        );
      } else if (r.status === 401)
        console.error(
          "[crownfall] platform server key rejected; results remain queued",
        );
    }
    return delivered;
  }
}
