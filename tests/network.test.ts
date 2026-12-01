import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { createGameServer } from "../server/rooms.ts";
import { NakaAdapter } from "../server/platform.ts";
import { rankings } from "../shared/rules.ts";
async function client(url: string) {
  const ws = new WebSocket(url);
  const messages: any[] = [];
  ws.on("message", (b) => messages.push(JSON.parse(String(b))));
  await new Promise<void>((r) => ws.once("open", r));
  return {
    ws,
    messages,
    send: (m: unknown) => ws.send(JSON.stringify(m)),
    wait: async (fn: (x: any) => boolean) => {
      for (let i = 0; i < 300; i++) {
        const m = messages.find(fn);
        if (m) return m;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw Error("message timeout");
    },
  };
}
for (const n of [2, 6])
  test(`${n} real sockets share a match and reject another player's action`, async () => {
    const server = await createGameServer({ port: 0, host: "127.0.0.1" });
    const clients: Awaited<ReturnType<typeof client>>[] = [];
    try {
      for (let i = 0; i < n; i++) {
        const c = await client(server.url);
        clients.push(c);
        c.send(
          i === 0
            ? { type: "create", name: "Host", job: "knight" }
            : {
                type: "join",
                code: (await clients[0].wait((m) => m.type === "welcome")).code,
                name: `P${i}`,
                job: "mage",
              },
        );
        await c.wait((m) => m.type === "welcome");
        if (i) c.send({ type: "ready", ready: true });
      }
      await clients[0].wait(
        (m) =>
          m.type === "snapshot" &&
          m.room.seats.length === n &&
          m.room.seats.every((s: any) => s.ready),
      );
      clients[0].send({ type: "start" });
      const initial = await clients[0].wait(
        (m) => m.type === "snapshot" && m.room.game,
      );
      assert.equal(initial.room.game.players.length, n);
      clients[1].send({ type: "action", action: { type: "roll" } });
      await clients[1].wait((m) => m.type === "error");
      clients[0].send({ type: "action", action: { type: "roll" } });
      const rolled = await clients[1].wait(
        (m) => m.type === "snapshot" && m.room.game?.phase === "move",
      );
      assert.ok(rolled.room.game.dice >= 1);
      const welcome = await clients[0].wait((m) => m.type === "welcome");
      const replacement = await client(server.url);
      clients.push(replacement);
      replacement.send({
        type: "resume",
        code: welcome.code,
        token: welcome.token,
      });
      const resumed = await replacement.wait(
        (m) => m.type === "snapshot" && m.room.game,
      );
      assert.equal(resumed.room.seats.length, n);
      assert.equal(resumed.room.game.phase, "move");
    } finally {
      clients.forEach((c) => c.ws.terminate());
      await server.close();
    }
  });
test("PvP snapshots publish who is locked and reveal both choices only after both act", async () => {
  const server = await createGameServer({ port: 0, host: "127.0.0.1", rng: () => 0 });
  const a = await client(server.url);
  const b = await client(server.url);
  try {
    a.send({ type: "create", name: "Host", job: "knight" });
    const host = await a.wait((m) => m.type === "welcome");
    b.send({ type: "join", code: host.code, name: "Challenger", job: "mage" });
    const guest = await b.wait((m) => m.type === "welcome");
    b.send({ type: "ready", ready: true });
    await a.wait((m) => m.type === "snapshot" && m.room.seats[1]?.ready);
    a.send({ type: "start" });
    await a.wait((m) => m.type === "snapshot" && m.room.game?.phase === "roll");
    for (const [turn, c] of [a, b].entries()) {
      const inPhase = (phase: string) => (m: any) =>
        m.type === "snapshot" && m.room.game?.phase === phase && m.room.game.turn === turn;
      c.send({ type: "action", action: { type: "roll" } });
      await c.wait(inPhase("move"));
      c.send({ type: "action", action: { type: "move", node: 1 } });
      await c.wait(inPhase("encounter"));
      if (turn === 0) {
        c.send({ type: "action", action: { type: "end" } });
        await b.wait((m) => m.type === "snapshot" && m.room.game?.turn === 1);
      }
    }
    b.send({ type: "action", action: { type: "challenge", target: host.id } });
    await b.wait((m) => m.type === "snapshot" && m.room.game?.phase === "combat");
    b.send({ type: "action", action: { type: "fight", choice: "skill", skill: 0, exchange: 0 } });
    const [waiting, selected] = await Promise.all([a, b].map((c) => c.wait(
      (m) => m.type === "snapshot" && m.room.duelLocked?.includes(guest.id),
    )));
    assert.deepEqual(waiting.room.game.battle.choices, {});
    assert.equal(waiting.room.game.lastExchange, undefined);
    assert.deepEqual(selected.room.game.battle.choices[guest.id], { type: "skill", skill: 0 });
    a.send({ type: "action", action: { type: "fight", choice: "guard", exchange: 0 } });
    const [settledA, settledB] = await Promise.all([a, b].map((c) => c.wait(
      (m) => m.type === "snapshot" && m.room.game?.battle?.exchange === 1,
    )));
    assert.deepEqual(settledA.room.duelLocked, []);
    assert.equal(settledA.room.game.lastExchange.attacker.choice, "skill");
    assert.equal(settledA.room.game.lastExchange.defender.choice, "guard");
    assert.deepEqual(settledA.room.game.lastExchange, settledB.room.game.lastExchange);
    b.send({ type: "action", action: { type: "fight", choice: "attack", exchange: 0 } });
    await b.wait((m) => m.type === "error" && m.message.includes("ยกนี้จบแล้ว"));
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    await server.close();
  }
});
test("bot-filled practice reaches result under hard clock", async () => {
  const server = await createGameServer({
    port: 0,
    host: "127.0.0.1",
    matchMs: 150,
    botMs: 10,
  });
  const c = await client(server.url);
  try {
    c.send({ type: "create", name: "Player", job: "ranger" });
    await c.wait((m) => m.type === "welcome");
    c.send({ type: "bot", add: true });
    await c.wait((m) => m.type === "snapshot" && m.room.seats.length === 2);
    c.send({ type: "start" });
    await c.wait(
      (m) => m.type === "snapshot" && m.room.game?.phase === "finished",
    );
  } finally {
    c.ws.terminate();
    await server.close();
  }
});
test("temporary lobby disconnect retains seat and resume token", async () => {
  const server = await createGameServer({ port: 0, host: "127.0.0.1" });
  const a = await client(server.url);
  let b: Awaited<ReturnType<typeof client>> | undefined;
  try {
    a.send({ type: "create", name: "Host", job: "knight" });
    const w = await a.wait((m) => m.type === "welcome");
    a.ws.terminate();
    await new Promise((r) => setTimeout(r, 30));
    b = await client(server.url);
    b.send({ type: "resume", code: w.code, token: w.token });
    const s = await b.wait((m) => m.type === "snapshot");
    assert.equal(s.room.seats.length, 1);
    assert.equal(s.room.host, w.id);
  } finally {
    a.ws.terminate();
    b?.ws.terminate();
    await server.close();
  }
});
test("host leaving a finished match transfers rematch control", async () => {
  const server = await createGameServer({
    port: 0,
    host: "127.0.0.1",
    matchMs: 100,
  });
  const a = await client(server.url),
    b = await client(server.url);
  try {
    a.send({ type: "create", name: "Host", job: "knight" });
    const w = await a.wait((m) => m.type === "welcome");
    b.send({ type: "join", name: "Next", job: "mage", code: w.code });
    const wb = await b.wait((m) => m.type === "welcome");
    b.send({ type: "ready", ready: true });
    await a.wait(
      (m) =>
        m.type === "snapshot" &&
        m.room.seats.length === 2 &&
        m.room.seats.every((p: any) => p.ready),
    );
    a.send({ type: "start" });
    await a.wait(
      (m) => m.type === "snapshot" && m.room.game?.phase === "finished",
    );
    a.send({ type: "leave" });
    await b.wait((m) => m.type === "snapshot" && m.room.host === wb.id);
    b.send({ type: "rematch" });
    await b.wait(
      (m) => m.type === "snapshot" && !m.room.game && m.room.seats.length === 1,
    );
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    await server.close();
  }
});
test("a platform match uses verified profiles and waits for everyone to choose a job", async () => {
  const roster = [
    { userId: "a", username: "จาก NAKALITE A", avatar: "https://example.test/a.png" },
    { userId: "b", username: "จาก NAKALITE B" },
  ];
  const server = await createGameServer({
    port: 0,
    host: "127.0.0.1",
    platform: {
      identify: async (token) => ({
        player: roster.find((p) => p.userId === token)!,
        session: { sessionId: "approved-session", roster },
      }),
      flush: async () => new Map(),
      report: async () => "saved",
    },
  });
  const a = await client(server.url);
  const b = await client(server.url);
  let resumed: Awaited<ReturnType<typeof client>> | undefined;
  try {
    a.send({ type: "launch", token: "a", session: "different-session" });
    await a.wait((m) => m.type === "error");
    a.send({ type: "launch", token: "a", session: "approved-session", name: "untrusted" });
    const welcome = await a.wait((m) => m.type === "welcome");
    b.send({ type: "launch", token: "b", session: "approved-session" });
    const preparing = await b.wait((m) => m.type === "snapshot" && m.room.seats.every((s: any) => s.online));
    assert.equal(preparing.room.game, undefined);
    assert.equal(preparing.room.seats[0].name, roster[0].username);
    assert.equal(preparing.room.seats[0].avatar, roster[0].avatar);
    assert.deepEqual(preparing.room.seats.map((s: any) => s.job), [undefined, undefined]);
    b.send({ type: "job", job: "invalid" });
    await b.wait((m) => m.type === "error");
    a.send({ type: "job", job: "paladin" });
    const picked = await b.wait((m) => m.type === "snapshot" && m.room.seats[0].job === "paladin");
    assert.equal(picked.room.game, undefined);
    a.ws.terminate();
    await b.wait((m) => m.type === "snapshot" && m.room.seats[0].ready && !m.room.seats[0].online);
    b.send({ type: "job", job: "warlock" });
    const waiting = await b.wait((m) => m.type === "snapshot" && m.room.seats.every((s: any) => s.ready));
    assert.equal(waiting.room.game, undefined);
    resumed = await client(server.url);
    resumed.send({ type: "resume", code: welcome.code, token: welcome.token });
    const started = await resumed.wait((m) => m.type === "snapshot" && m.room.game);
    assert.deepEqual(started.room.game.players.map((p: any) => [p.id, p.job]), [["a", "paladin"], ["b", "warlock"]]);
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    resumed?.ws.terminate();
    await server.close();
  }
});
test("finished platform match retries a failed durable enqueue", async () => {
  let reports = 0;
  let firstGame: unknown;
  const platform = {
    identify: async (token: string) => ({
      player: { userId: token, username: token },
      session: {
        sessionId: "test-session",
        roster: [
          { userId: "a", username: "A" },
          { userId: "b", username: "B" },
        ],
      },
    }),
    flush: async () => new Map(),
    report: async (g: unknown) => {
      reports++;
      if (reports === 1) {
        firstGame = JSON.stringify(g);
        throw Error("temporary write failure");
      }
      assert.equal(JSON.stringify(g), firstGame);
      return "saved";
    },
  };
  const server = await createGameServer({
    port: 0,
    host: "127.0.0.1",
    matchMs: 100,
    platform,
  });
  const a = await client(server.url),
    b = await client(server.url);
  try {
    a.send({ type: "launch", token: "a" });
    await a.wait((m) => m.type === "welcome");
    b.send({ type: "launch", token: "b" });
    await b.wait((m) => m.type === "welcome");
    a.send({ type: "job", job: "knight" });
    b.send({ type: "job", job: "mage" });
    await a.wait((m) => m.type === "snapshot" && m.room.delivery === "saved");
    assert.equal(reports, 2);
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    await server.close();
  }
});
test("match end posts the final ranking for the full verified roster to the result API", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crownfall-"));
  const file = join(dir, "pending.json");
  const roster = [
    { userId: "000000000000000000000001", username: "A" },
    { userId: "000000000000000000000002", username: "B" },
  ];
  const sessionId = "000000000000000000000003";
  const results: { url: string; method?: string; key: string | null; body: any }[] = [];
  const platform = new NakaAdapter({
    url: "https://api.test/api",
    key: "test-server-key",
    file,
    fetch: async (input, init) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body));
      if (url.endsWith("/identify"))
        return Response.json({
          status: true,
          data: { player: roster.find((p) => p.userId === body.token), session: { sessionId, roster } },
        });
      results.push({ url, method: init?.method, key: new Headers(init?.headers).get("authorization"), body });
      return Response.json({
        status: true,
        data: { sessionId, status: "finished", replayed: false, payouts: [] },
      });
    },
  });
  const server = await createGameServer({ port: 0, host: "127.0.0.1", matchMs: 300, platform });
  const a = await client(server.url), b = await client(server.url);
  try {
    a.send({ type: "launch", token: roster[0].userId });
    b.send({ type: "launch", token: roster[1].userId });
    await Promise.all([a.wait((m) => m.type === "welcome"), b.wait((m) => m.type === "welcome")]);
    a.send({ type: "job", job: "knight" });
    b.send({ type: "job", job: "mage" });
    await a.wait((m) => m.room?.game?.phase === "roll");
    assert.equal(results.length, 0);
    b.ws.terminate();
    const { room } = await a.wait((m) => m.room?.delivery === "บันทึกผลกับ NAKALITE แล้ว");
    assert.equal(room.game.phase, "finished");
    assert.equal(results.length, 1);
    const [result] = results;
    assert.equal(result.url, `https://api.test/api/internal/game-sessions/${sessionId}/result`);
    assert.equal(result.method, "POST");
    assert.equal(result.key, "Bearer test-server-key");
    assert.deepEqual(result.body.players, rankings(room.game).map((p) => ({
      userId: p.id, rank: p.rank, score: p.wealth, xp: 0, ko: 0, revives: 0, hunts: 0,
      playtimeSec: Math.round((room.game.endedAt - room.game.startedAt) / 1000),
    })));
    assert.equal(result.body.startedAt, new Date(room.game.startedAt).toISOString());
    assert.equal(result.body.endedAt, new Date(room.game.endedAt).toISOString());
    assert.equal(result.body.mode, "classic");
    assert.equal(result.body.map, "aurora-isle");
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), []);
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("secret quests stay private in both players' snapshots and after resume", async () => {
  const server = await createGameServer({port:0,host:"127.0.0.1",rng:()=>0.4});
  const sockets: Awaited<ReturnType<typeof client>>[] = [];
  try {
    const a = await client(server.url); sockets.push(a);
    a.send({type:"create",name:"Alice",job:"knight"});
    const host = await a.wait(m => m.type === "welcome");
    const b = await client(server.url); sockets.push(b);
    b.send({type:"join",code:host.code,name:"Bob",job:"mage"});
    const guest = await b.wait(m => m.type === "welcome");
    b.send({type:"ready",ready:true});
    await a.wait(m => m.type === "snapshot" && m.room.seats[1]?.ready);
    a.send({type:"start"});
    const [one,two] = await Promise.all([a,b].map(c => c.wait(m => m.type === "snapshot" && m.room.game)));
    for (const [snapshot, own] of [[one,host.id],[two,guest.id]]) {
      assert.ok(snapshot.room.game.players.find((p:any) => p.id === own).secretQuest);
      assert.equal(snapshot.room.game.players.find((p:any) => p.id !== own).secretQuest,undefined);
    }
    const resumed = await client(server.url); sockets.push(resumed);
    resumed.send({type:"resume",code:host.code,token:host.token});
    const restored = await resumed.wait(m => m.type === "snapshot" && m.room.game);
    assert.deepEqual(restored.room.game.players.find((p:any) => p.id === host.id).secretQuest,
      one.room.game.players.find((p:any) => p.id === host.id).secretQuest);
    assert.equal(restored.room.game.players.find((p:any) => p.id === guest.id).secretQuest,undefined);
  } finally {
    sockets.forEach(c => c.ws.terminate());
    await server.close();
  }
});

test("purchased forecasts stay private on real snapshots and resume",async()=>{
  let draw=0.5;
  const server=await createGameServer({port:0,host:"127.0.0.1",rng:()=>draw});
  const a=await client(server.url),b=await client(server.url);
  const clients=[a,b];
  try{
    a.send({type:"create",name:"Host",job:"knight"});
    const host=await a.wait(m=>m.type==="welcome");
    b.send({type:"join",code:host.code,name:"Guest",job:"mage"});
    const guest=await b.wait(m=>m.type==="welcome");
    b.send({type:"ready",ready:true});
    await a.wait(m=>m.room?.seats[1]?.ready);
    a.send({type:"start"});await a.wait(m=>m.room?.game);
    const latest=()=>a.messages.findLast(m=>m.type==="snapshot"&&m.room.game).room.game;
    async function step(c:typeof a,action:unknown,value=0.5){
      const revision=latest().revision;draw=value;c.send({type:"action",action});
      return (await a.wait(m=>m.room?.game?.revision>revision)).room.game;
    }
    async function guestTurn(){
      const g=await step(b,{type:"roll"},0);
      await step(b,{type:"move",node:g.destinations[0]},0.5);
      await step(b,{type:"end"});
    }
    await step(a,{type:"roll"},0.99);await step(a,{type:"move",node:26});await step(a,{type:"end"});
    await guestTurn();
    await step(a,{type:"roll"},0.4);await step(a,{type:"move",node:29});
    await step(a,{type:"challenge"});
    for(const choice of ["skill","break","attack"]){
      if(latest().phase!=="combat")break;
      await step(a,{type:"fight",choice,skill:0},0);
    }
    assert.equal(latest().towns[29].owner,host.id);
    await step(a,{type:"end"});await guestTurn();
    await step(a,{type:"roll"},0);await step(a,{type:"move",node:28});await step(a,{type:"end"});
    await guestTurn();await step(a,{type:"roll"},0);await step(a,{type:"move",node:29});
    const purchased=await step(a,{type:"townService",service:"forecast"},0);
    const guestView=(await b.wait(m=>m.room?.game?.revision===purchased.revision)).room.game;
    assert.ok(purchased.players.find((p:any)=>p.id===host.id).forecast);
    assert.equal(purchased.worldForecast,undefined);
    assert.equal(guestView.worldForecast,undefined);
    assert.equal(guestView.players.find((p:any)=>p.id===host.id).forecast,undefined);
    assert.equal(guestView.players.find((p:any)=>p.id===guest.id).forecast,undefined);
    assert.doesNotMatch(purchased.lastLandingEvent.detail,/โกเลม|โจรเล็ง|สงบ/);
    const resumed=await client(server.url);clients.push(resumed);
    resumed.send({type:"resume",code:host.code,token:host.token});
    const restored=(await resumed.wait(m=>m.room?.game)).room.game;
    assert.deepEqual(restored.players.find((p:any)=>p.id===host.id).forecast,
      purchased.players.find((p:any)=>p.id===host.id).forecast);
    assert.equal(restored.worldForecast,undefined);
  }finally{clients.forEach(c=>c.ws.terminate());await server.close();}
});
