import {privateGameView} from "./game-view.ts";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import {
  createGame,
  act,
  advanceTimeout,
  autoAction,
  autoFight,
} from "../shared/rules.ts";
import { validJob, type RoomView, type LobbySeat } from "../shared/protocol.ts";
import { JOB_IDS, type Action, type Game } from "../shared/types.ts";
interface PlatformProfile {
  userId: string;
  username: string;
  avatar?: string;
}
export interface PlatformIdentity {
  player: PlatformProfile;
  session: {
    sessionId: string;
    roster: PlatformProfile[];
  };
}
export interface Platform {
  identify(token: string): Promise<PlatformIdentity>;
  report(game: Game, sessionId: string): Promise<string>;
  flush(): Promise<ReadonlyMap<string, string>>;
}
interface Member extends LobbySeat {
  token: string;
  socket?: WebSocket;
  awayAt?: number;
}
interface Room {
  code: string;
  host: string;
  members: Member[];
  game?: Game;
  platform: boolean;
  sessionId?: string;
  waitingUntil?: number;
  finishedAt?: number;
  delivery?: string;
  reporting?: boolean;
  reportRetryAt?: number;
  resultStored?: boolean;
  botAt: number;
}
export interface ServerOptions {
  port: number;
  host?: string;
  root?: string;
  matchMs?: number;
  botMs?: number;
  rng?: () => number;
  platform?: Platform;
  origins?: string[];
}
const secureRandom = () => randomInt(0, 0x1000000) / 0x1000000;
const opaque = () => randomBytes(24).toString("hex");
const send = (ws: WebSocket, m: unknown) => {
  if (ws.readyState === WebSocket.OPEN) {
    if (ws.bufferedAmount > 1024 * 1024) {
      ws.close(1008, "Slow connection");
      return;
    }
    ws.send(JSON.stringify(m));
  }
};
const safeName = (s: unknown) =>
  typeof s === "string"
    ? s
        .replace(/[<>\x00-\x1f]/g, "")
        .trim()
        .slice(0, 20) || "นักผจญภัย"
    : "นักผจญภัย";
const profileName = (name: string) => name.replace(/[\x00-\x1f]/g, "").trim().slice(0, 64) || "ผู้เล่น NAKALITE";
function profileAvatar(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {}
}
export async function createGameServer(opts: ServerOptions) {
  const rng = opts.rng ?? secureRandom;
  const rooms = new Map<string, Room>();
  const sockets = new Map<WebSocket, { room: Room; member: Member }>();
  const root = resolve(opts.root ?? "dist");
  const http = createServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (req.url === "/health") {
        res.setHeader("Content-Type", "application/json");
        res.end('{"ok":true,"game":"crownfall"}');
        return;
      }
      try {
        const path = decodeURIComponent(
          new URL(req.url ?? "/", "http://local").pathname,
        );
        const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
        if (!file.startsWith(root + sep)) {
          res.writeHead(403);
          res.end();
          return;
        }
        const bytes = await readFile(file);
        const mime: Record<string, string> = {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".jpg": "image/jpeg",
          ".woff2": "font/woff2",
        };
        res.setHeader(
          "Content-Type",
          mime[extname(file)] ?? "application/octet-stream",
        );
        res.end(bytes);
      } catch {
        res.writeHead(404);
        res.end("Build the game with npm run build, or use Vite on port 5174.");
      }
    },
  );
  const wss = new WebSocketServer({
    server: http,
    path: "/ws",
    maxPayload: 4096,
    verifyClient: ({ origin }, done) =>
      done(
        !origin || !opts.origins?.length || opts.origins.includes(origin),
        403,
        "Origin not allowed",
      ),
  });
  const view = (r: Room, viewer: string): RoomView => {
    const game = r.game ? privateGameView(r.game,viewer) : undefined;
    const duelLocked = game?.battle?.kind === "pvp"
      ? Object.keys(game.battle.choices)
      : undefined;
    if (game?.battle) {
      const own = game.battle.choices[viewer];
      game.battle.choices = own ? { [viewer]: own } : {};
    }
    return {
      code: r.code,
      host: r.host,
      seats: r.members.map(({ id, name, job, avatar, bot, ready, socket }) => ({
        id,
        name,
        job,
        avatar,
        bot,
        ready,
        online: bot || socket?.readyState === WebSocket.OPEN,
      })),
      game,
      duelLocked,
      platform: r.platform,
      waitingUntil: r.waitingUntil,
      delivery: r.delivery,
    };
  };
  const broadcast = (r: Room) => {
    for (const m of r.members)
      if (m.socket)
        send(m.socket, {
          type: "snapshot",
          room: view(r, m.id),
          now: Date.now(),
        });
  };
  const finish = async (r: Room) => {
    if (!r.game || r.game.phase !== "finished") return;
    r.finishedAt ??= Date.now();
    if (
      r.platform &&
      opts.platform &&
      !r.reporting &&
      !r.resultStored &&
      Date.now() >= (r.reportRetryAt ?? 0)
    ) {
      r.reporting = true;
      r.delivery = "กำลังบันทึกผล";
      broadcast(r);
      try {
        r.delivery = await opts.platform.report(r.game, r.sessionId!);
        r.resultStored = true;
      } catch {
        r.delivery = "กำลังลองบันทึกผลอีกครั้ง";
        r.reportRetryAt = Date.now() + 1000;
      } finally {
        r.reporting = false;
      }
      broadcast(r);
    }
  };
  const start = (r: Room) => {
    if (r.game && r.game.phase !== "finished") throw Error("เกมเริ่มแล้ว");
    if (
      r.members.length < 2 ||
      r.members.some((m) => !m.ready || (!m.bot && m.socket?.readyState !== WebSocket.OPEN))
    )
      throw Error("ต้องมี 2–6 คนและทุกคนพร้อม");
    r.game = createGame(
      r.members.map(({ id, name, job, bot }) => {
        if (!job) throw Error("ผู้เล่นต้องเลือกอาชีพก่อน");
        return { id, name, job, bot };
      }),
      Date.now(),
      rng,
    );
    if (opts.matchMs) r.game.deadline = r.game.startedAt + opts.matchMs;
    r.botAt = Date.now() + (opts.botMs ?? 1200);
    delete r.finishedAt;
    delete r.waitingUntil;
    delete r.delivery;
    r.reporting = false;
    r.resultStored = false;
    delete r.reportRetryAt;
  };
  const startWhenReady = (room: Room) => {
    if (room.platform && !room.game &&
        room.members.every((m) => m.job && m.ready && m.socket?.readyState === WebSocket.OPEN))
      start(room);
  };
  const attach = (ws: WebSocket, r: Room, m: Member) => {
    const old = m.socket;
    if (old && old !== ws) {
      sockets.delete(old);
      send(old, { type: "replaced" });
      old.close(1000, "Replaced");
    }
    m.socket = ws;
    delete m.awayAt;
    sockets.set(ws, { room: r, member: m });
    send(ws, { type: "welcome", id: m.id, code: r.code, token: m.token });
    startWhenReady(r);
    broadcast(r);
  };
  const transferHost = (r: Room) => {
    if (!r.members.some((m) => m.id === r.host && m.socket)) {
      r.host =
        r.members.find((m) => !m.bot && m.socket)?.id ??
        r.members.find((m) => !m.bot)?.id ??
        "";
      const host = r.members.find((m) => m.id === r.host);
      if (host) host.ready = true;
    }
  };
  const disconnect = (ws: WebSocket, leave = false) => {
    const pair = sockets.get(ws);
    if (!pair) return;
    sockets.delete(ws);
    const { room: r, member: m } = pair;
    if (m.socket !== ws) return;
    delete m.socket;
    m.awayAt = Date.now();
    if (leave && !r.platform && (!r.game || r.game.phase === "finished")) {
      r.members = r.members.filter((x) => x !== m);
      transferHost(r);
    }
    if (!r.members.some((x) => !x.bot) && !r.platform) rooms.delete(r.code);
    else broadcast(r);
  };
  wss.on("connection", (ws, req) => {
    let count = 0,
      windowAt = Date.now(),
      busy = false;
    const ip = req.socket.remoteAddress ?? "";
    if (
      [...wss.clients].filter(
        (c) => (c as WebSocket & { ip?: string }).ip === ip,
      ).length >= 24
    ) {
      ws.close(1008, "Too many connections");
      return;
    }
    (ws as WebSocket & { ip?: string }).ip = ip;
    ws.on("message", async (data) => {
      if (Date.now() - windowAt >= 1000) {
        count = 0;
        windowAt = Date.now();
      }
      if (++count > 30) {
        ws.close(1008, "Rate limit");
        return;
      }
      try {
        const msg = JSON.parse(String(data));
        if (!msg || typeof msg !== "object" || Array.isArray(msg))
          throw Error("คำสั่งไม่ถูกต้อง");
        if (msg.type === "ping") {
          send(ws, { type: "pong", now: Date.now() });
          return;
        }
        if (busy) throw Error("กำลังตรวจสอบตัวตน");
        const existing = sockets.get(ws);
        if (msg.type === "resume") {
          if (existing) throw Error("เชื่อมต่ออยู่แล้ว");
          const r = rooms.get(String(msg.code));
          const m = r?.members.find((x) => x.token === msg.token);
          if (!r || !m || typeof msg.token !== "string")
            throw Error("ห้องหมดอายุ กรุณาเข้าเกมใหม่");
          if (r.waitingUntil && Date.now() >= r.waitingUntil)
            throw Error("ห้องหมดอายุ กรุณากลับไปเปิดเกมจาก NAKALITE");
          attach(ws, r, m);
          return;
        }
        if (msg.type === "launch") {
          if (!opts.platform || existing || typeof msg.token !== "string")
            throw Error("ไม่สามารถเปิดเกมได้");
          busy = true;
          try {
            const identity = await opts.platform.identify(msg.token);
            if (ws.readyState !== WebSocket.OPEN) return;
            const s = identity.session;
            if (msg.session !== undefined && msg.session !== s.sessionId)
              throw Error("ลิงก์เปิดเกมไม่ตรงกับแมตช์ใน NAKALITE");
            if (
              s.roster.length < 2 ||
              s.roster.length > 6 ||
              !s.roster.some((p) => p.userId === identity.player.userId) ||
              new Set(s.roster.map((p) => p.userId)).size !== s.roster.length
            )
              throw Error("รายชื่อผู้เล่นไม่ถูกต้อง");
            let r = rooms.get(s.sessionId);
            if (!r) {
              r = {
                code: s.sessionId,
                sessionId: s.sessionId,
                host: s.roster[0].userId,
                members: s.roster.map((p) => ({
                  id: p.userId,
                  name: profileName(p.username),
                  avatar: profileAvatar(p.avatar),
                  bot: false,
                  ready: false,
                  online: false,
                  token: opaque(),
                })),
                platform: true,
                waitingUntil: Date.now() + 90000,
                botAt: 0,
              };
              rooms.set(r.code, r);
            }
            if (r.waitingUntil && Date.now() >= r.waitingUntil)
              throw Error("หมดเวลาเตรียมตัว กรุณากลับไปเปิดเกมจาก NAKALITE");
            const m = r.members.find((x) => x.id === identity.player.userId);
            if (!m) throw Error("ไม่อยู่ในรายชื่อ");
            m.name = profileName(identity.player.username);
            m.avatar = profileAvatar(identity.player.avatar);
            attach(ws, r, m);
          } finally {
            busy = false;
          }
          return;
        }
        if (msg.type === "create" || msg.type === "join") {
          if (opts.platform) throw Error("กรุณาเปิดเกมจาก NAKALITE");
          if (existing) throw Error("อยู่ในห้องแล้ว");
          if (!validJob(msg.job)) throw Error("เลือกอาชีพก่อน");
          let r: Room | undefined;
          if (msg.type === "create") {
            if (rooms.size >= 200) throw Error("ห้องเต็ม");
            const code = () =>
              Array.from(
                { length: 5 },
                () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[randomInt(24)],
              ).join("");
            let key = code();
            while (rooms.has(key)) key = code();
            r = { code: key, host: "", members: [], platform: false, botAt: 0 };
            rooms.set(key, r);
          } else r = rooms.get(String(msg.code).toUpperCase());
          if (!r) throw Error("ไม่พบห้องนี้");
          if (r.game) throw Error("ห้องนี้เริ่มเกมแล้ว");
          if (r.members.length >= 6) throw Error("ห้องเต็มแล้ว");
          const m: Member = {
            id: opaque().slice(0, 12),
            name: safeName(msg.name),
            job: msg.job,
            bot: false,
            ready: r.members.length === 0,
            online: true,
            token: opaque(),
          };
          r.members.push(m);
          r.host ||= m.id;
          attach(ws, r, m);
          return;
        }
        if (!existing) throw Error("กรุณาเข้าห้องก่อน");
        const { room: r, member: m } = existing;
        if (msg.type === "leave") {
          disconnect(ws, true);
          send(ws, { type: "left" });
          return;
        }
        if (msg.type === "action") {
          if (
            !r.game ||
            !msg.action ||
            typeof msg.action !== "object" ||
            Array.isArray(msg.action)
          )
            throw Error("เกมยังไม่เริ่ม");
          const now = Date.now();
          const revision = r.game.revision;
          advanceTimeout(r.game, now, rng);
          try {
            act(r.game, m.id, msg.action as Action, now, rng);
          } catch (error) {
            if (r.game.revision !== revision) {
              broadcast(r);
              void finish(r);
            }
            throw error;
          }
          r.botAt = Date.now() + (opts.botMs ?? 1200);
          broadcast(r);
          void finish(r);
          return;
        }
        if (r.platform) {
          if (msg.type !== "job") throw Error("จัดการห้องผ่าน NAKALITE");
          if (r.game || m.ready) throw Error("ยืนยันอาชีพแล้ว");
          if (!r.waitingUntil || Date.now() >= r.waitingUntil)
            throw Error("หมดเวลาเลือกอาชีพ กรุณากลับ NAKALITE");
          if (!validJob(msg.job)) throw Error("อาชีพไม่ถูกต้อง");
          m.job = msg.job;
          m.ready = true;
          startWhenReady(r);
          broadcast(r);
          return;
        }
        if (msg.type === "rematch") {
          if (m.id !== r.host || r.game?.phase !== "finished")
            throw Error("เฉพาะเจ้าของห้องหลังจบเกม");
          r.members = r.members.filter((s) => s.bot || s.socket);
          for (const s of r.members) s.ready = s.bot || s.id === r.host;
          delete r.game;
          delete r.finishedAt;
          broadcast(r);
          return;
        }
        if (r.game) throw Error("เกมเริ่มแล้ว");
        if (msg.type === "ready")
          m.ready = m.id === r.host || msg.ready === true;
        else if (msg.type === "job") {
          if (!validJob(msg.job)) throw Error("อาชีพไม่ถูกต้อง");
          m.job = msg.job;
        } else if (msg.type === "bot") {
          if (m.id !== r.host) throw Error("เฉพาะเจ้าของห้อง");
          if (msg.add) {
            if (r.members.length >= 6) throw Error("ห้องเต็ม");
            const i = r.members.length;
            const available = JOB_IDS.filter((job) => !r.members.some((seat) => seat.job === job));
            r.members.push({
              id: "bot-" + opaque().slice(0, 8),
              name: `ผู้พิทักษ์ ${i}`,
              job: available[randomInt(available.length)],
              bot: true,
              ready: true,
              online: true,
              token: opaque(),
            });
          } else {
            const index = r.members.findLastIndex((s) => s.bot);
            if (index >= 0) r.members.splice(index, 1);
          }
        } else if (msg.type === "start") {
          if (m.id !== r.host) throw Error("เฉพาะเจ้าของห้อง");
          start(r);
        } else throw Error("ไม่รู้จักคำสั่ง");
        broadcast(r);
      } catch (error) {
        send(ws, {
          type: "error",
          message: error instanceof Error ? error.message : "คำสั่งไม่ถูกต้อง",
        });
      }
    });
    ws.on("close", () => disconnect(ws));
    ws.on("error", () => disconnect(ws));
  });
  const timer = setInterval(() => {
    const now = Date.now();
    for (const r of rooms.values()) {
      if (
        r.finishedAt &&
        now - r.finishedAt > 300000 &&
        (!r.platform || r.resultStored)
      ) {
        for (const m of r.members) m.socket?.close(1000, "Match expired");
        rooms.delete(r.code);
        continue;
      }
      if (!r.game) {
        if (!r.platform) {
          const before = r.members.length;
          r.members = r.members.filter(
            (m) => m.bot || !m.awayAt || now - m.awayAt < 120000,
          );
          if (before !== r.members.length) {
            transferHost(r);
            broadcast(r);
          }
          if (!r.members.some((m) => !m.bot)) {
            rooms.delete(r.code);
            continue;
          }
        }
        if (r.waitingUntil && now >= r.waitingUntil) {
          for (const m of r.members)
            if (m.socket) {
              send(m.socket, {
                type: "error",
                message: "ผู้เล่นเข้าหรือเลือกอาชีพไม่ครบใน 90 วินาที กรุณากลับ NAKALITE",
              });
              m.socket.close(1000, "Launch expired");
            }
          rooms.delete(r.code);
        }
        continue;
      }
      const g = r.game;
      if (g.phase === "finished") {
        void finish(r);
        continue;
      }
      const rev = g.revision;
      const wasSpinningTreasure = !!g.treasureSpin;
      advanceTimeout(g, now, rng);
      if (wasSpinningTreasure && g.treasureResult)
        r.botAt = now + (opts.botMs ?? 1200);
      if ((g.phase as string) !== "finished" && now >= r.botAt) {
        const p = r.members[g.turn];
        const defender = g.battle?.target
          ? r.members.find((m) => m.id === g.battle!.target)
          : undefined;
        const isAuto = (m: Member) =>
          m.bot || (!m.socket && !!m.awayAt && now - m.awayAt > 30000);
        if (
          g.phase === "combat" &&
          defender &&
          isAuto(defender) &&
          !g.battle!.choices[defender.id]
        ) {
          const q = g.players.find((p) => p.id === defender.id)!;
          act(
            g,
            q.id,
            autoFight(q,g.battle),
            now,
            rng,
          );
        } else if (isAuto(p)) {
          if (g.battle?.kind === "pvp" && !g.battle.choices[p.id])
            act(g, p.id, autoFight(g.players[g.turn],g.battle), now, rng);
          else autoAction(g, now, rng, false);
        }
        r.botAt = now + (opts.botMs ?? 1200);
      }
      if (g.revision !== rev) broadcast(r);
      void finish(r);
      if (
        !r.members.some((m) => m.socket) &&
        r.members
          .filter((m) => !m.bot)
          .every((m) => m.awayAt && now - m.awayAt > 120000) &&
        !r.platform
      )
        rooms.delete(r.code);
    }
  }, 100);
  const flush = setInterval(() => {
    void opts.platform?.flush().then((delivered) => {
      for (const [sessionId, status] of delivered) {
        const room = rooms.get(sessionId);
        if (room?.game?.phase !== "finished") continue;
        room.delivery = status;
        broadcast(room);
      }
    }).catch(() => {});
  }, 60000);
  await new Promise<void>((r) =>
    http.listen(opts.port, opts.host ?? "0.0.0.0", r),
  );
  const address = http.address();
  const port =
    typeof address === "object" && address ? address.port : opts.port;
  return {
    url: `ws://127.0.0.1:${port}/ws`,
    port,
    close: async () => {
      clearInterval(timer);
      clearInterval(flush);
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((r) => wss.close(() => r()));
      await new Promise<void>((r) => http.close(() => r()));
    },
  };
}
