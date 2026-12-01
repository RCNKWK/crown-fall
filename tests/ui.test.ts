import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh } from "three";
import { buildTileLandmark } from "../client/src/board-landmarks.ts";
import { treasureSectors, treasureWheelAngle } from "../client/src/treasure-wheel.ts";
import { MAP, TOWN_LANDMARKS } from "../shared/map.ts";
import { escapeHtml, canAct, formatTime } from "../client/src/ui.ts";
import * as wheel from "../client/src/wheel.ts";
import { createGame } from "../shared/rules.ts";
test("each town has its own landmark and an independently colored ownership flag", () => {
  const scene = new Group();
  const towns = MAP.filter((tile) => tile.kind === "town");
  const names = new Set<string>();
  const silhouettes = new Set<string>();
  const flags = new Set();
  for (const tile of towns) {
    const name = TOWN_LANDMARKS[tile.id];
    assert.ok(name);
    names.add(name);
    const landmark = buildTileLandmark(scene, tile);
    assert.ok(landmark?.flag);
    flags.add(landmark.flag.material);
    const geometry: string[] = [];
    landmark.root.traverse((part) => {
      if (part instanceof Mesh) geometry.push(part.geometry.type);
    });
    silhouettes.add(geometry.join());
  }
  assert.equal(names.size, towns.length);
  assert.equal(silhouettes.size, towns.length);
  assert.equal(flags.size, towns.length);
});
test("names cannot inject markup into panels", () => {
  assert.equal(
    escapeHtml('<img onerror="x">'),
    "&lt;img onerror=&quot;x&quot;&gt;",
  );
});
test("only active player and battle defender receive controls", () => {
  const g = createGame(
    [
      { id: "a", name: "A", job: "knight", bot: false },
      { id: "b", name: "B", job: "mage", bot: false },
    ],
    0,
  );
  assert.equal(canAct(g, "b"), false);
  assert.equal(canAct(g, "a"), true);
  g.phase = "finished";
  assert.equal(canAct(g, "a"), false);
});
test("clock never displays negative remaining time", () => {
  assert.equal(formatTime(-1000), "00:00");
  assert.equal(formatTime(65000), "01:05");
});
test("the treasure wheel eases to a stop on each weighted sector", () => {
  const expectedCenters = [18, 64.8, 154.8, 252, 309.6, 345.6];
  for (const [index, center] of expectedCenters.entries()) {
    const turns = [0, 0.25, 0.5, 0.75, 1].map((progress) => treasureWheelAngle(index, progress));
    const travel = turns.slice(1).map((angle, i) => angle - turns[i]);
    assert.ok(travel.every((delta, i) => delta > 0 && (i === 0 || delta < travel[i - 1])));
    assert.ok(Math.abs(((turns[4] + center) % 360)) < 1e-8 ||
      Math.abs(((turns[4] + center) % 360) - 360) < 1e-8);
    assert.ok(Math.abs(treasureSectors[index].center - center) < 1e-8);
  }
});
test("wheel slows throughout the spin and settles on each rolled value", () => {
  const start = 0.35;
  const expectedDegrees = [90, 30, -30, -90, -150, -210];
  for (const [index, degrees] of expectedDegrees.entries()) {
    const value = index + 1;
    const angles = [0, 0.25, 0.5, 0.75, 1].map((progress) =>
      wheel.wheelAngle(start, value, progress),
    );
    assert.ok(Math.abs(angles[0] - start) < 1e-9);
    const distances = angles.slice(1).map((angle, i) => angles[i] - angle);
    assert.ok(
      distances.every(
        (distance, i) => distance > 0 && (i === 0 || distance < distances[i - 1]),
      ),
    );
    const expected = (degrees * Math.PI) / 180;
    assert.ok(Math.abs(Math.sin((angles[4] - expected) / 2)) < 1e-9);
  }
});
test("wheel presentation only starts for a fresh roll and leaves time to move", () => {
  const roll = createGame(
    [
      { id: "a", name: "A", job: "knight", bot: false },
      { id: "b", name: "B", job: "mage", bot: false },
    ],
    0,
  );
  const move = { ...roll, phase: "move", dice: 3, destinations: [3, 29] } as const;
  const next = { ...move, destinations: [...move.destinations] };
  assert.equal(wheel.rollSpinDuration(roll, next, 0, false), 2800);
  assert.equal(wheel.rollSpinDuration(next, next, 0, false), undefined);
  assert.equal(wheel.rollSpinDuration(undefined, next, 0, false), undefined);
  assert.equal(wheel.rollSpinDuration(roll, { ...next, turn: 1 }, 0, false), undefined);
  assert.equal(wheel.rollSpinDuration(roll, next, next.turnEnds - 1500, false), 500);
  assert.equal(wheel.rollSpinDuration(roll, next, 0, true), 0);
});
