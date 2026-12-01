import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../shared/rules.ts";
import { JOB_IDS } from "../shared/types.ts";
import { JOB_TRAITS, JOB_PATHS } from "../shared/job-traits.ts";
import { jobPathChoices, relicShopMarkup, playerBuildMarkup, bossContributionMarkup } from "../client/src/progression.ts";
test("each playable job exposes a passive and two named paths with pre-roll controls", () => {
  const names = new Set<string>();
  for (const job of JOB_IDS) {
    const g = createGame([{ id: "a", name: "A", job, bot: false }, { id: "b", name: "B", job: "mage", bot: false }], 1000);
    const p = g.players[0];
    assert.ok(JOB_TRAITS[job].description.length > 10);
    JOB_PATHS[job].forEach(path => names.add(path.name));
    assert.equal((jobPathChoices(p, true).match(/ disabled/g) ?? []).length, 2);
    p.level = 3;
    assert.doesNotMatch(jobPathChoices(p, true), / disabled/);
    assert.match(jobPathChoices(p, true), /data-cmd="choose-path"/);
    p.jobPath = 0;
    assert.match(jobPathChoices(p, true), new RegExp(JOB_PATHS[job][0].name));
    assert.doesNotMatch(jobPathChoices(p, true), /data-cmd/);
    assert.match(playerBuildMarkup(p), /ตราผู้ท้าชิง 0/);
  }
  assert.equal(names.size, 22);
});
test("relic shop exposes three buy actions and boss contributions escape player names", () => {
  const g = createGame([{ id: "a", name: "<img onerror=x>", job: "knight", bot: false }, { id: "b", name: "B", job: "mage", bot: false }], 1000);
  assert.equal((relicShopMarkup(g.players[0]).match(/data-cmd="buy-relic"/g) ?? []).length, 3);
  g.players[0].relic = "guardian";
  assert.match(relicShopMarkup(g.players[0]), /สวมอยู่/);
  g.bossDamage = { a: 20 };
  const markup = bossContributionMarkup(g);
  assert.match(markup, /20 ดาเมจ/);
  assert.doesNotMatch(markup, /<img/);
});
