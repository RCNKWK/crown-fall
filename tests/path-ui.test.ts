import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../shared/rules.ts';
import { JOB_IDS } from '../shared/types.ts';
import { pathOptions } from '../shared/path-combat.ts';
import { JOB_PATHS } from '../shared/job-traits.ts';
import { pathOptionsMarkup, selectedPathOption, pathTileDetailsMarkup, jobPathChoices, pathTrainingSkill } from '../client/src/progression.ts';
const game = () => createGame([{ id: 'a', name: 'Alice', job: 'mage', bot: false }, { id: 'b', name: '<Bob>', job: 'knight', bot: false }], 1000);
test('path options keep valid selection and lock the submitted option', () => {
  const p = game().players[0];
  p.jobPath = 0;
  assert.equal(selectedPathOption(p, 'release'), 'release');
  assert.equal(selectedPathOption(p, 'toxin'), 'bank');
  assert.match(pathOptionsMarkup(p, 'release', true), /disabled/);
  assert.match(pathOptionsMarkup(p, 'release', true), /value="release" selected/);
  delete p.jobPath;
  assert.equal(pathOptionsMarkup(p, undefined, false), '');
});
test('path cards expose both skill names, tradeoffs and counterplay', () => {
  const p = game().players[0];
  p.level = 3;
  const html = jobPathChoices(p, true);
  for (const path of JOB_PATHS.mage) {
    assert.ok(html.includes(path.tradeoff));
    assert.ok(html.includes(path.counterplay));
    for (const name of path.skills)
      assert.ok(html.includes(name));
  }
  p.jobPath = 1;
  assert.equal(pathTrainingSkill(p, 0).name, JOB_PATHS.mage[1].skills[0]);
});
test('tile details expose site owner, charges and town ward with escaped names', () => {
  const g = game();
  g.pathSites = [{ kind: 'shrine', node: 1, owner: 'b', charges: 2, expiresRound: 5 }];
  g.towns[1] = { owner: 'b', level: 1, ward: 40 };
  const html = pathTileDetailsMarkup(g, 1);
  assert.match(html, /40/);
  assert.match(html, /2/);
  assert.match(html, /&lt;Bob&gt;/);
  assert.doesNotMatch(html, /<Bob>/);
  g.round = 5;
  assert.doesNotMatch(pathTileDetailsMarkup(g, 1), /ศาลศรัทธา/);
});
test('all twenty-two paths expose their training names and valid option choices', () => {
  for (const job of JOB_IDS) {
    const p = game().players[0];
    p.job = job;
    p.level = 3;
    for (const path of [0, 1] as const) {
      p.jobPath = path;
      assert.equal(pathTrainingSkill(p, 0).name, JOB_PATHS[job][path].skills[0]);
      assert.equal(pathTrainingSkill(p, 1).name, JOB_PATHS[job][path].skills[1]);
      assert.ok(jobPathChoices(p, true).includes(JOB_PATHS[job][path].tradeoff));
      for (const option of pathOptions(p))
        assert.match(pathOptionsMarkup(p, option.value, false), new RegExp(`value="${option.value}" selected`));
    }
  }
});
test('oath choices explain the first-cast lock and training previews preserve player rank', () => {
  const p = game().players[0];
  p.job = "paladin";
  p.jobPath = 1;
  assert.match(pathOptionsMarkup(p, "wrath", false), /คงอยู่ตลอดการต่อสู้/);
  assert.match(pathOptionsMarkup(p, "wrath", false), /ภายหลังไม่เปลี่ยนคำสัตย์/);
  const before = structuredClone(p);
  pathTrainingSkill(p, 0, 3);
  assert.deepEqual(p, before);
});
