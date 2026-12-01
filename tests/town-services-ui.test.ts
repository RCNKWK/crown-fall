import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../shared/rules.ts";
import { MAP } from "../shared/map.ts";
import { townServiceMarkup, townServicePreview } from "../client/src/town-services.ts";
const seats = [
  { id: "p0", name: "Alice", job: "knight" as const, bot: false },
  { id: "p1", name: "<img src=x onerror=alert(1)>", job: "mage" as const, bot: false },
];
test("all eight towns expose their service in the map destination preview", () => {
  const game = createGame(seats, 1000);
  for (const town of MAP.filter((node) => node.kind === "town")) {
    const preview = townServicePreview(game, game.players[0], town.id);
    assert.ok(preview.length > 10, town.name);
    assert.match(preview, /ยึดเมือง/);
  }
});
test("service buttons show the server quote, visitor toll and disabled explanations", () => {
  const game = createGame(seats, 1000);
  const player = game.players[0];
  player.pos = 13;
  game.towns[13] = { owner: "p1", level: 2 };
  const markup = townServiceMarkup(game, player);
  assert.match(markup, /data-cmd="town-service"/);
  assert.match(markup, /data-service="potion"/);
  assert.match(markup, /155/);
  assert.match(markup, /ค่าผ่านทาง 90/);
  assert.doesNotMatch(markup, /<img/);
  player.items = ["potion", "dice", "curse", "potion"];
  const full = townServiceMarkup(game, player);
  assert.equal((full.match(/ disabled/g) ?? []).length, 3);
  assert.match(full, /กระเป๋าเต็ม/);
});
test("ferry markup offers only exact server-approved targets and a clear destination", () => {
  const game = createGame(seats, 1000);
  game.players[0].pos = 5;
  game.towns[5] = { owner: "p0", level: 1 };
  const markup = townServiceMarkup(game, game.players[0]);
  assert.match(markup, /data-target="13"/);
  assert.match(markup, /data-target="25"/);
  assert.match(markup, /ส่วนลดเจ้าของเมือง 50%/);
  game.cityBoss = { node: 5, level: 1 };
  assert.doesNotMatch(townServiceMarkup(game, game.players[0]), /data-cmd="town-service"/);
  assert.match(townServiceMarkup(game, game.players[0]), /ปราบบอส/);
});
