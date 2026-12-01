import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, act } from "../shared/rules.ts";
const setup = () => {
  const g = createGame([{ id: "a", name: "Alice", job: "knight", bot: false }, { id: "b", name: "Bob", job: "mage", bot: false }], 1000);
  g.players[0].pos = 29;
  g.towns[29] = { owner: "a", level: 1 };
  g.phase = "encounter";
  g.round = 3;
  return g;
};
test("observatory plans a real invasion and the next round consumes exactly that plan", () => {
  const g = setup();
  act(g, "a", { type: "townService", service: "forecast" }, 1001, () => 0);
  assert.equal(g.players[0].coins, 260);
  assert.equal(g.players[0].forecast?.type, "invasion");
  assert.equal(g.players[0].forecast?.node, 1);
  assert.equal(g.players[0].forecast?.round, 4);
  assert.equal(g.phase, "end");
  g.turn = 1;
  act(g, "b", { type: "end" }, 1002, () => { throw Error("must use the purchased plan"); });
  assert.equal(g.cityBoss?.node, 1);
  assert.equal(g.lastWorldEvent?.round, 4);
  assert.equal(g.worldForecast, undefined);
});
test("a calm forecast is preserved instead of drawing another event", () => {
  const g = setup();
  act(g, "a", { type: "townService", service: "forecast" }, 1001, () => 0.9);
  assert.equal(g.players[0].forecast?.type, "calm");
  g.turn = 1;
  act(g, "b", { type: "end" }, 1002, () => { throw Error("calm is also a planned result"); });
  assert.equal(g.cityBoss, undefined);
  assert.equal(g.lastWorldEvent, undefined);
});
test("repeated forecast purchases are atomic and the plan is shared across purchasers", () => {
  const g = setup();
  act(g, "a", { type: "townService", service: "forecast" }, 1001, () => 0.2);
  const forecast = structuredClone(g.players[0].forecast);
  g.phase = "encounter";
  const before = structuredClone(g);
  assert.throws(() => act(g, "a", { type: "townService", service: "forecast" }, 1002, () => 0));
  assert.deepEqual(g, before);
  g.turn = 1;
  g.players[1].pos = 29;
  g.phase = "encounter";
  act(g, "b", { type: "townService", service: "forecast" }, 1003, () => { throw Error("reuse plan"); });
  assert.deepEqual(g.players[1].forecast, forecast);
  assert.equal(g.players[1].coins, 175);
  assert.doesNotMatch(g.lastLandingEvent!.detail, /โจร|บุก|สงบ/);
});
test("a planned theft never invents coins if the targeted player loses their money", () => {
  const g = setup();
  act(g, "a", { type: "townService", service: "forecast" }, 1001, () => 0.2);
  g.players[0].coins = 0;
  g.turn = 1;
  act(g, "b", { type: "end" }, 1002, () => 0.5);
  assert.equal(g.players[0].coins, 45); // owned town pays only after the zero-value theft
  assert.equal(g.lastWorldEvent, undefined);
});
