import type { RoomView } from "../../shared/protocol.ts";
export class Network {
  private socket?: WebSocket;
  private retry = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;
  private pending?: unknown;
  private launch?: string;
  private resume?: { code: string; token: string };
  private sessionId = new URLSearchParams(location.search).get("session");
  readonly platformEntry: boolean;
  id = "";
  constructor(
    private snapshot: (room: RoomView, now: number) => void,
    private status: (message: string) => void,
    private error: (message: string) => void,
    private left: () => void,
  ) {
    try {
      this.resume =
        JSON.parse(sessionStorage.getItem("crownfall-resume") ?? "null") ??
        undefined;
    } catch {}
    const token = new URLSearchParams(location.hash.slice(1)).get("token");
    this.platformEntry = !!(token || this.sessionId);
    if (token) {
      this.launch = token;
      this.resume = undefined;
      this.persistResume();
      history.replaceState(null, "", location.pathname + location.search);
    } else if (this.sessionId && this.resume?.code !== this.sessionId) this.resume = undefined;
    this.connect();
  }
  private connect() {
    this.status("กำลังเชื่อมต่อ…");
    const url =
      import.meta.env.VITE_WS_URL ||
      `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    const ws = new WebSocket(url);
    this.socket = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.status("");
      if (this.resume) this.send({ type: "resume", ...this.resume });
      else if (this.launch) this.send({
        type: "launch",
        token: this.launch,
        session: this.sessionId ?? undefined,
      });
      else if (this.platformEntry) this.error("กรุณากลับไปเปิดเกมจาก NAKALITE อีกครั้ง");
      else if (this.pending) {
        this.send(this.pending);
        this.pending = undefined;
      }
    };
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === "welcome") {
          this.id = m.id;
          this.resume = { code: m.code, token: m.token };
          this.persistResume();
          if (this.platformEntry && !this.sessionId) {
            this.sessionId = m.code;
            const url = new URL(location.href);
            url.searchParams.set("session", m.code);
            history.replaceState(null, "", url);
          }
          this.launch = undefined;
        } else if (m.type === "snapshot") this.snapshot(m.room, m.now);
        else if (m.type === "error") {
          this.error(m.message);
          if (m.message.includes("ห้องหมดอายุ")) {
            this.resume = undefined;
            this.persistResume();
            this.left();
          }
        } else if (m.type === "replaced") {
          this.stopped = true;
          this.status("เปิดเกมในแท็บอื่นแล้ว · รีโหลดเพื่อกลับเข้าเล่น");
        } else if (m.type === "left") {
          this.resume = undefined;
          this.persistResume();
          this.id = "";
          this.left();
        }
      } catch {
        this.error("อ่านข้อมูลจากเซิร์ฟเวอร์ไม่ได้");
      }
    };
    ws.onclose = (e) => {
      if (this.stopped) return;
      if (e.code === 1000) {
        this.resume = undefined;
        this.persistResume();
        this.status("");
        this.left();
        return;
      }
      this.status("การเชื่อมต่อหลุด · กำลังกลับเข้าเกม…");
      this.timer = setTimeout(
        () => this.connect(),
        Math.min(500 * 2 ** this.retry++, 4000),
      );
    };
    ws.onerror = () => this.status("ยังเชื่อมต่อเซิร์ฟเวอร์ไม่ได้ · กำลังลองใหม่");
  }
  private persistResume() {
    try {
      if (this.resume) sessionStorage.setItem("crownfall-resume", JSON.stringify(this.resume));
      else sessionStorage.removeItem("crownfall-resume");
    } catch {}
  }
  send(message: unknown) {
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify(message));
    else if (!this.resume) this.pending = message;
    else this.error("รอเชื่อมต่อใหม่ก่อนส่งคำสั่ง");
  }
}
