import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, act } from "../shared/rules.ts";
import { routeOptions, routeTo } from "../shared/map.ts";
import type { Action } from "../shared/types.ts";
const setup = () => {
  const g = createGame([{ id: "a", name: "Alice", job: "knight", bot: false }, { id: "b", name: "Bob", job: "mage", bot: false }], 1000);
  g.players[0].pos = 2;
  g.phase = "move";
  g.dice = 3;
  g.destinations = [35];
  return g;
};
test("multiple legal routes to the same tile retain the legacy default", () => {
  const paths = routeOptions(2, 35, 3);
  assert.deepEqual(paths, [[32, 33, 35], [32, 34, 35]]);
  assert.deepEqual(routeTo(2, 35, 3), paths[0]);
});
test("selected paths drive ambushes, traps and the authoritative movement record", () => {
  const g = setup();
  g.traps = [{ node: 33, by: "b", expiresRound: 3 }];
  act(g, "a", { type: "move", node: 35, path: [32, 34, 35] } as Action, 1001, () => 0.5);
  assert.equal(g.players[0].hp, 88);
  assert.equal(g.traps.length, 1);
  assert.deepEqual(g.lastMove?.path, [32, 34, 35]);
  assert.equal(g.lastMove?.start, 2);
  assert.equal(g.lastMove?.player, "a");
  assert.equal(g.lastLandingEvent?.node, 35);
});
test("forged paths fail before changing any resource or position", () => {
  for (const path of [[32, 33], [32, 32, 35], [32, 34, 33], [32, 999, 35], [32, 34, 35, 18]]) {
    const g = setup();
    const before = structuredClone(g);
    assert.throws(() => act(g, "a", { type: "move", node: 35, path } as Action, 1001, () => 0.5));
    assert.deepEqual(g, before);
  }
});
test("outer roads stay safe and inner road damage never knocks a player out", () => {
  const g = setup();
  g.players[0].hp = 5;
  act(g, "a", { type: "move", node: 35, path: [32, 33, 35] } as Action, 1001, () => 0.5);
  assert.equal(g.players[0].hp, 1);
  const outer = setup();
  outer.players[0].pos = 0;
  outer.destinations = [3];
  act(outer, "a", { type: "move", node: 3, path: [1, 2, 3] } as Action, 1001, () => 0.5);
  assert.equal(outer.players[0].hp, 100);
});
test("bots select a trap-free alternate path to the same destination", async () => {
  const { autoAction } = await import("../shared/rules.ts");
  const g = setup();
  g.traps = [{ node: 33, by: "b", expiresRound: 3 }];
  autoAction(g, 1001, () => 0.5);
  assert.deepEqual(g.lastMove?.path, [32, 34, 35]);
});
