import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createGame, maxHp } from '../shared/rules.ts';
import type { Game, Job, PathOption, FightChoice } from '../shared/types.ts';
function arena(job: Job, path: 0 | 1, energy = 0) {
  const g = createGame([{ id: 'a', name: 'A', job, bot: false }, { id: 'b', name: 'B', job: 'cleric', bot: false }], 1000);
  const p = g.players[0];
  p.jobPath = path;
  p.pathEnergy = energy;
  for (const p of g.players) {
    p.level = 3;
    p.hp = maxHp(p);
    p.armor = 1;
    p.pos = 2;
  }
  g.phase = 'encounter';
  act(g, 'a', { type: 'challenge', target: 'b' }, 1001, () => 0);
  return g;
}
function turn(g: Game, choice: FightChoice, skill?: 0 | 1, option?: PathOption, right: FightChoice = 'attack') {
  act(g, 'a', { type: 'fight', choice, skill, option }, 1002, () => 0);
  act(g, 'b', { type: 'fight', choice: right }, 1003, () => 0);
}
const states = (g: Game) => (g.battle ?? g.pendingBattles?.[0].battle)!.jobStates!;
test('knight counter chain refunds one resolve after reading an attack', () => { const g = arena('knight', 0); turn(g, 'guard'); turn(g, 'skill', 0); assert.equal(states(g).a.resolve, 1); assert.equal(states(g).a.recovery![0], 0); });
test('knight city guardian banks energy from a confirmed guard', () => { const g = arena('knight', 1); turn(g, 'guard'); assert.equal(g.players[0].pathEnergy, 1); });
test('elemental weaver banks runes by alternating spells', () => { const g = arena('mage', 0); turn(g, 'skill', 0, 'bank'); turn(g, 'skill', 1, 'bank'); assert.equal(states(g).a.runes, 2); });
test('time mage leaves a visible delayed spell which guard mitigates', () => { const g = arena('mage', 1); turn(g, 'skill', 0); assert.ok(states(g).b.echo); turn(g, 'guard', undefined, undefined, 'guard'); assert.match(g.lastExchange!.result!, /เวทหน่วง|เวทเวลา/); assert.ok(g.lastExchange!.defender.damage > 0); });
test('berserker frenzy blocks recovery while active', () => { const g = arena('berserker', 0); turn(g, 'skill', 0); assert.ok(states(g).a.frenzy); const before = structuredClone(g); assert.throws(() => act(g, 'a', { type: 'fight', choice: 'skill', skill: 1 }, 1003, () => 0)); assert.deepEqual(g, before); });
test('pain eater postpones wounds and can spend fury to stop bleeding', () => { const g = arena('berserker', 1); turn(g, 'attack'); assert.ok(states(g).a.bleed! > 0); turn(g, 'skill', 1, undefined, 'guard'); assert.equal(states(g).a.bleed ?? 0, 0); });
test('light judge declares an enemy command and earns conviction on a match', () => { const g = arena('paladin', 0); turn(g, 'skill', 0, 'attack'); assert.equal(states(g).a.judgment, 'attack'); turn(g, 'attack'); assert.equal(states(g).a.conviction, 2); });
test('oath keeper loses accumulated conviction when breaking its own oath', () => { const g = arena('paladin', 1); turn(g, 'skill', 0, 'mercy'); states(g).a.conviction = 3; turn(g, 'break'); assert.equal(states(g).a.conviction, 0); assert.match(g.lastExchange!.result!, /ผิดคำสัตย์/); });
test('toxicologist wither poison reduces actual guard healing', () => { const g = arena('assassin', 0); g.players[1].hp = 70; turn(g, 'skill', 0, 'wither'); assert.equal(states(g).b.poison!.formula, 'wither'); turn(g, 'guard', undefined, undefined, 'guard'); assert.equal(g.lastExchange!.defender.healing, 6); });
test('shadow killer can cloak and a guard break exposes it', () => { const g = arena('assassin', 1); turn(g, 'skill', 0); assert.equal(states(g).a.cloak, true); turn(g, 'guard', undefined, undefined, 'break'); assert.equal(states(g).a.cloak, false); assert.match(g.lastExchange!.result!, /เปิดเผย/); });
test('hundred-form monk completes a cleansing attack-guard-finisher sequence', () => { const g = arena('monk', 0); turn(g, 'attack'); turn(g, 'guard'); states(g).a.poison = { turns: 2, potency: 4 }; turn(g, 'skill', 1); assert.equal(states(g).a.poison, undefined); assert.match(g.lastExchange!.result!, /กระบวนชำระ/); });
test('counter master reads a command to deliver a guarding counter', () => { const g = arena('monk', 1); turn(g, 'guard', undefined, 'attack'); assert.ok(g.lastExchange!.defender.damage > 0); assert.match(g.lastExchange!.result!, /อ่านทาง/); });
test('pilgrim enters battle with faith earned from shrines', () => { const g = arena('cleric', 0, 2); assert.equal(states(g).a.faith, 2); assert.equal(g.players[0].pathEnergy, 0); });
test('redeemer turns cleansed conditions into marks then spends them', () => { const g = arena('cleric', 1); g.battle!.jobStates = { a: { poison: { turns: 2, potency: 4 } } }; turn(g, 'skill', 0); assert.equal(states(g).a.purity, 1); turn(g, 'skill', 1, 'wrath'); assert.equal(states(g).a.purity, 0); assert.match(g.lastExchange!.result!, /ตราชำระ/); });
test('shapeshifter spends nature and bear-to-wolf transition snares its enemy', () => { const g = arena('druid', 0); turn(g, 'skill', 0); turn(g, 'skill', 1); assert.equal(states(g).a.nature, 1); assert.ok(states(g).b.snare); });
test('grove keeper spends harvested energy on a restorative transformation', () => { const g = arena('druid', 1, 2); g.players[0].hp = 50; turn(g, 'skill', 0); assert.equal(states(g).a.growth, 0); assert.ok(g.lastExchange!.attacker.healing! >= 16); });
test('sniper chooses between keeping aim and reloading its magazine', () => { const g = arena('gunslinger', 0); g.battle!.jobStates = { a: { ammo: 1 } }; turn(g, 'guard', undefined, 'bank'); assert.equal(states(g).a.ammo, 1); assert.equal(states(g).a.aim, 1); turn(g, 'guard', undefined, 'reload'); assert.equal(states(g).a.ammo, 3); assert.equal(states(g).a.aim, 0); });
test('sheriff reloads after reading the marked rival guard break', () => { const g = arena('gunslinger', 1); g.players[0].pathTarget = 'b'; turn(g, 'attack', undefined, undefined, 'break'); assert.equal(states(g).a.ammo, 3); });
test('curse lord punishes its openly declared forbidden command', () => { const g = arena('warlock', 0); turn(g, 'skill', 0, 'guard'); assert.equal(states(g).b.hex!.forbidden, 'guard'); turn(g, 'guard', undefined, undefined, 'guard'); assert.ok(g.lastExchange!.defender.damage >= 8); assert.match(g.lastExchange!.result!, /ฝืนคำสาป/); });
test('pact maker sacrifices combat maximum HP and telegraphs its demon order', () => { const g = arena('warlock', 1); turn(g, 'skill', 0, 'attack'); assert.equal(states(g).a.pact, true); assert.equal(states(g).a.demonIntent, 'attack'); assert.ok(g.players[0].hp <= Math.floor(maxHp(g.players[0]) * .8)); turn(g, 'attack', undefined, undefined, 'guard'); assert.match(g.lastExchange!.result!, /อสูร.*ป้องกัน|ป้องกัน.*อสูร/); });
test('unavailable battle options reject atomically', () => { const g = arena('knight', 0); const before = structuredClone(g); assert.throws(() => act(g, 'a', { type: 'fight', choice: 'skill', skill: 0, option: 'wither' }, 1002, () => 0)); assert.deepEqual(g, before); });
test('world marks never match an absent NPC player ID', () => {
  for (const job of ['ranger', 'gunslinger'] as const) {
    const g = arena(job, job === 'ranger' ? 0 : 1);
    delete g.battle;
    g.phase = 'encounter';
    g.players[1].pos = 0;
    act(g, 'a', { type: 'challenge' }, 1001, () => 0);
    g.battle!.hp = g.battle!.maxHp = 300;
    g.battle!.intent = { label: 'ทลายการ์ด', stance: 'break', bonus: 0 };
    act(g, 'a', { type: 'fight', choice: job === 'ranger' ? 'skill' : 'attack', skill: job === 'ranger' ? 1 : undefined }, 1002, () => 0);
    if (job === 'ranger')
      assert.equal(g.battle!.enemyJobState!.snare!.potency, 9);
    else
      assert.equal(g.battle!.jobStates!.a.ammo, 2);
    assert.doesNotMatch(g.lastExchange!.result!, /ผู้มีค่าหัว|บ่วงระบุตัว/);
  }
});
test('oath healing is applied on the ordinary command which completes the oath', () => {
  const g = arena('paladin', 1);
  turn(g, 'skill', 0, 'mercy');
  states(g).a.oathRounds = 1;
  g.players[0].hp = 50;
  turn(g, 'guard', undefined, undefined, 'guard');
  assert.equal(g.lastExchange!.attacker.healing, 16);
  assert.equal(g.players[0].hp, 66);
});
test('delayed spell damage triggers neither direct-hit thorns nor weapon leech', () => {
  const g = arena('mage', 1);
  g.players[1].armorEffect = 'thorns';
  g.players[0].weaponEffect = 'leech';
  turn(g, 'skill', 0, undefined, 'guard');
  g.players[0].hp = 50;
  turn(g, 'guard', undefined, undefined, 'guard');
  assert.ok(g.lastExchange!.defender.damage > 0);
  assert.equal(g.lastExchange!.attacker.reflectedDamage, 0);
  assert.equal(g.lastExchange!.attacker.healing, 0);
});
for (const side of ["attacker", "defender"] as const) {
  test(`wolf life steal cannot revive a dead ${side}`, () => {
    const g = arena("druid", 0);
    const index = side === "attacker" ? 0 : 1;
    const wolf = g.players[index];
    wolf.job = "druid";
    wolf.jobPath = 0;
    wolf.hp = 1;
    g.battle!.jobStates = { [wolf.id]: { form: "wolf" } };
    turn(g, "attack");
    assert.equal(g.lastExchange![side].hpAfter, 0);
    assert.equal(g.lastExchange![side].healing, 0);
  });
}
