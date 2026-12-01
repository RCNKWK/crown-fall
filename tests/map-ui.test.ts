import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../shared/rules.ts";
import { regionalGuide, routeChoiceMarkup, regionMarkup } from "../client/src/map-guide.ts";
import { privateGameView } from "../server/game-view.ts";
const game = () => createGame([{ id: "a", name: "Alice", job: "knight", bot: false }, { id: "b", name: "<script>x</script>", job: "mage", bot: false }], 1000);
test("regional guide explains all four purposes, services and private progress", () => {
  const g = game();
  const markup = regionalGuide(g, g.players[0]);
  for (const label of ["ป่าสนมรกต", "อ่าวอำพัน", "ทุ่งหมอกม่วง", "ที่ราบจันทรา", "3 ครั้ง", "หอดูดาว", "โรงตีเหล็ก"])
    assert.ok(markup.includes(label), label);
  assert.doesNotMatch(markup, /<script>/);
  assert.match(regionMarkup(g, g.players[0], 18), /คำสาป/);
});
test("route options show the exact selected path and its hazards", () => {
  const g = game();
  g.players[0].pos = 2;
  g.dice = 3;
  g.traps = [{ node: 33, by: "b", expiresRound: 3 }];
  const markup = routeChoiceMarkup(g, g.players[0], 35, 1);
  assert.equal((markup.match(/data-cmd="move-route"/g) ?? []).length, 2);
  assert.match(markup, /data-route="1" aria-pressed="true"/);
  assert.match(markup, /12 HP/);
  assert.match(markup, /#33.*#35.*#36/);
  assert.doesNotMatch(markup, /<script>/);
});
test("view projection hides world plans and rival forecasts without mutating server state", () => {
  const g = game();
  g.worldForecast = { round: 4, type: "invasion", node: 1 };
  g.players[0].forecast = structuredClone(g.worldForecast);
  g.players[1].forecast = { round: 3, type: "calm" };
  const view = privateGameView(g, "a");
  assert.equal(view.worldForecast, undefined);
  assert.deepEqual(view.players[0].forecast, g.players[0].forecast);
  assert.equal(view.players[1].forecast, undefined);
  assert.ok(g.worldForecast);
  assert.ok(g.players[1].forecast);
});
