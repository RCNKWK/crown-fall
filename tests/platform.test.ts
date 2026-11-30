import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NakaAdapter } from "../server/platform.ts";
import { createGame } from "../shared/rules.ts";
const game = () => {
  const g = createGame(
    [
      { id: "a", name: "A", job: "knight", bot: false },
      { id: "b", name: "B", job: "mage", bot: false },
    ],
    1000,
  );
  g.phase = "finished";
  return g;
};
test("result is durable before first network call and retry survives adapter restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crownfall-"));
  const file = join(dir, "pending.json");
  let received: any;
  try {
    const bad = new NakaAdapter({
      url: "https://api.test/api",
      key: "secret",
      file,
      fetch: async () => {
        const saved = JSON.parse(await readFile(file, "utf8"));
        assert.equal(saved.length, 1);
        throw Error("offline");
      },
    });
    assert.match(await bad.report(game(), "s1"), /คิว/);
    const good = new NakaAdapter({
      url: "https://api.test/api",
      key: "secret",
      file,
      fetch: async (_url, init) => {
        received = JSON.parse(String(init?.body));
        return Response.json({
          status: true,
          data: { sessionId: "s1", status: "finished", replayed: true, payouts: [] },
        });
      },
    });
    assert.equal((await good.flush()).get("s1"), "บันทึกผลกับ NAKALITE แล้ว");
    assert.equal(received.players.length, 2);
    assert.equal(received.players[0].rank, 1);
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("an unrelated HTTP 200 cannot acknowledge a queued match result", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crownfall-"));
  const file = join(dir, "pending.json");
  try {
    const adapter = new NakaAdapter({
      url: "https://api.test/api",
      key: "secret",
      file,
      fetch: async () => Response.json({
        status: true,
        data: { sessionId: "another-match", status: "finished" },
      }),
    });
    assert.match(await adapter.report(game(), "s1"), /คิว/);
    assert.equal(JSON.parse(await readFile(file, "utf8"))[0].id, "s1");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("invalid launch token cannot identify and malformed roster is rejected", async () => {
  const a = new NakaAdapter({
    url: "https://api.test/api",
    key: "secret",
    file: "/unused",
    fetch: async () => new Response("{}", { status: 401 }),
  });
  await assert.rejects(a.identify("bad"), /หมดอายุ/);
  const b = new NakaAdapter({
    url: "https://api.test/api",
    key: "secret",
    file: "/unused",
    fetch: async () =>
      new Response(
        JSON.stringify({
          data: { player: { userId: "a" }, session: { roster: [] } },
        }),
        { status: 200 },
      ),
  });
  await assert.rejects(b.identify("token"), /ข้อมูล/);
});
test("bad server key keeps queued result, permanent rejection is quarantined", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crownfall-"));
  const file = join(dir, "pending.json");
  try {
    let status = 401;
    const a = new NakaAdapter({
      url: "https://api.test/api",
      key: "secret",
      file,
      fetch: async () => new Response("{}", { status }),
    });
    await a.report(game(), "s1");
    assert.equal(JSON.parse(await readFile(file, "utf8")).length, 1);
    status = 400;
    await a.flush();
    assert.equal(JSON.parse(await readFile(file, "utf8")).length, 0);
    assert.equal(
      JSON.parse(await readFile(file + ".rejected", "utf8")).length,
      1,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
