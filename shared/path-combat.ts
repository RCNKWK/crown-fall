import type { Battle, BattleChoice, FightChoice, JobCombatState, PathOption, Player, SkillSlot } from './types.ts';
import type { JobActionPlan } from './job-combat.ts';
import { playerJobPath } from './job-traits.ts';
import { SKILL_TREE, describeSkill, skillRank } from './skills.ts';
import { maxHp } from './player-stats.ts';
export function pathOptions(player: Player): {
  value: PathOption;
  label: string;
}[] {
  const path = player.jobPath;
  if (path === undefined)
    return [];
  if ((player.job === 'paladin' && path === 0) || (player.job === 'monk' && path === 1) || (player.job === 'warlock' && path === 0))
    return [{ value: 'attack', label: 'โจมตี' }, { value: 'guard', label: 'ป้องกัน' }, { value: 'skill', label: 'สกิล' }, { value: 'break', label: 'ทลายการ์ด' }];
  if (player.job === 'mage' && path === 0)
    return [{ value: 'bank', label: 'เก็บตราธาตุ' }, { value: 'release', label: 'ระเบิดตราทั้งหมด' }];
  if (player.job === 'paladin' && path === 1)
    return [{ value: 'mercy', label: 'สัตย์เมตตา · ห้ามทลายการ์ด' }, { value: 'wrath', label: 'สัตย์ห้าวหาญ · ห้ามป้องกัน' }];
  if (player.job === 'assassin' && path === 0)
    return [{ value: 'toxin', label: 'พิษเลือดไหล' }, { value: 'wither', label: 'พิษลดการรักษา' }];
  if (player.job === 'cleric' && path === 1)
    return [{ value: 'mercy', label: 'ใช้ตราเพื่อรักษา' }, { value: 'wrath', label: 'ใช้ตราเพื่อพิพากษา' }];
  if (player.job === 'gunslinger' && path === 0)
    return [{ value: 'bank', label: 'ป้องกันสะสมเล็ง' }, { value: 'reload', label: 'ป้องกันรีโหลด · เสียศูนย์เล็ง' }];
  if (player.job === 'warlock' && path === 1)
    return [{ value: 'attack', label: 'อสูรโจมตีในยกถัดไป' }, { value: 'guard', label: 'อสูรตั้งรับในยกถัดไป' }];
  return [];
}
export const FIGHT_NAMES: Record<FightChoice, string> = { attack: 'โจมตี', guard: 'ป้องกัน', skill: 'สกิล', break: 'ทลายการ์ด' };
export function pathSkillInfo(player: Player, slot: SkillSlot) {
  const path = playerJobPath(player);
  const rank = skillRank(player, slot);
  const stats = SKILL_TREE[player.job][slot].ranks[rank - 1];
  if (!path)
    return { name: SKILL_TREE[player.job][slot].name, description: undefined };
  let description = describeSkill(stats);
  const branch = player.jobPath;
  if (player.job === 'knight' && branch === 0 && slot === 0)
    description += ' · สวนโจมตีหรือสกิลสำเร็จ คืนพลังโล่ 1 และใช้ท่านี้ต่อได้ในยกถัดไป';
  if (player.job === 'mage' && branch === 0)
    description += ' · สลับธาตุได้ตรา 1 สูงสุด 3 เลือกเก็บหรือระเบิดเพิ่มตราละ 12 ดาเมจ';
  if (player.job === 'mage' && branch === 1)
    description = `โจมตี ×${(stats.power * .55).toFixed(2)} · ฝากเวท ${18 + player.level * 4 + (slot === 1 ? 8 : 0)} ดาเมจไว้ยกถัดไป · เป้าหมายตั้งรับลดครึ่งหนึ่งหรือล้างตราได้`;
  if (player.job === 'berserker' && branch === 0 && slot === 0)
    description += ' · คลุ้มคลั่ง 2 ยก โจมตีตามต่อ +12 และรับการรักษาไม่ได้';
  if (player.job === 'berserker' && branch === 1 && slot === 1)
    description += ' · ห้ามเลือดล้างบาดแผลค้างทั้งหมด';
  if (player.job === 'paladin' && slot === 0)
    description = `โจมตี ×${stats.power} · ลดดาเมจ 25% · ${branch === 0 ? 'ประกาศคำสั่งคู่แข่งยกถัดไป เดาถูกได้พลังพิพากษา 2' : 'เลือกสัตย์ห้ามทลายการ์ดหรือห้ามป้องกันตลอดไฟต์ รักษา 2 ยกได้พลัง 1 และฟื้น 8 HP ผิดสัตย์เสียพรทั้งหมด'}`;
  if (player.job === 'assassin' && branch === 0 && slot === 0)
    description = `โจมตี ×${stats.power} · เลือกพิษเลือดไหลชั้นละ 5 หรือพิษลดการรักษา 50% ชั้นละ 2 ดาเมจ · ซ้อน 3 ชั้น อายุ 3 ยก เปลี่ยนสูตรเริ่มที่ 1 ชั้น`;
  if (player.job === 'assassin' && branch === 1 && slot === 0)
    description = `โจมตี ×${(stats.power * .55).toFixed(2)} · พรางตัวให้การจู่โจมถัดไปเพิ่ม 24 · ศัตรูทลายการ์ดเพื่อเปิดเผยเงาได้`;
  if (player.job === 'monk' && branch === 0 && slot === 1)
    description += ' · โจมตี→ป้องกัน ชำระและฟื้น 12 / ป้องกัน→โจมตี เพิ่ม 24 / สกิล→โจมตี ทำศัตรูติดเย็น';
  if (player.job === 'monk' && branch === 1 && slot === 0)
    description += ' · อ่านคำสั่งถูกสวนเพิ่ม 20 เดาผิดรับแรงปะทะเพิ่ม';
  if (player.job === 'cleric' && branch === 1 && slot === 0)
    description += ' · เก็บตราชำระตามชนิดสถานะที่ล้าง สูงสุด 3';
  if (player.job === 'cleric' && branch === 1 && slot === 1)
    description = `โจมตี ×${stats.power} · ใช้ตราชำระทั้งหมด เลือกฟื้น HP หรือเพิ่มดาเมจ ตราละ 16`;
  if (player.job === 'druid' && branch === 0)
    description += ' · เปลี่ยนร่างใช้ธรรมชาติ 1 ตั้งรับฟื้น 1 / หมี→หมาป่า ตะครุบบ่วง / หมาป่า→หมี ชำระสถานะ';
  if (player.job === 'druid' && branch === 1)
    description += ' · ใช้พลังเก็บเกี่ยวรักษาเพิ่มหน่วยละ 8 HP';
  if (player.job === 'warlock' && branch === 0 && slot === 0)
    description += ' · เลือกคำสั่งต้องห้าม ฝืนใช้เสีย 8 HP ต่อยก อายุ 3 ยก';
  if (player.job === 'warlock' && branch === 1)
    description = `โจมตี ×${stats.power} · ${slot === 0 ? 'เรียก' : 'สั่ง'}อสูรด้วยการสละเพดาน HP 20% ตลอดไฟต์ · คำสั่งอสูรทำงานยกถัดไป โจมตี +16 (กันด้วยตั้งรับ) หรือรับแรงลด 20% (แก้ด้วยทลายการ์ด)`;
  return { name: path.skills[slot], description };
}
export function pathSkillUnavailable(player: Player, state: JobCombatState, slot: SkillSlot) {
  if (player.jobPath === undefined)
    return;
  if (player.job === 'berserker' && player.jobPath === 0 && state.frenzy && slot === 1)
    return 'คลุ้มคลั่งอยู่ · รักษาไม่ได้จนกว่าจะจบ';
  if (player.job === 'druid' && player.jobPath === 0 && (state.nature ?? 3) < 1 && state.form !== (slot === 0 ? 'bear' : 'wolf'))
    return 'ธรรมชาติหมด · ป้องกันเพื่อฟื้น 1';
}
export function combatMaxHp(player: Player, battle: Battle) {
  const state = battle.jobStates && Object.hasOwn(battle.jobStates, player.id) ? battle.jobStates[player.id] : undefined;
  return state?.pact ? Math.floor(maxHp(player) * 0.8) : maxHp(player);
}
export function applyPathCombat(player: Player, choice: BattleChoice, prior: JobCombatState, target: JobCombatState, opponent: BattleChoice, plan: JobActionPlan, opponentId?: string) {
  if (player.jobPath === undefined)
    return;
  const path = player.jobPath;
  const state = plan.state;
  const guard = choice.type === 'guard', cast = choice.type === 'skill', slot = choice.skill ?? 0;
  const option = choice.option ?? pathOptions(player)[0]?.value;
  const say = (text: string) => plan.messages.push(`${player.name} · ${text}`);
  switch (player.job) {
    case 'knight':
      if (path === 0 && cast && slot === 0 && (prior.resolve ?? 0) > 0) {
        if (opponent.type === 'attack' || opponent.type === 'skill') {
          state.resolve = 1;
          state.recovery![0] = 0;
          say('สวนถูกจังหวะ · ต่อกระบวนด้วยพลังโล่คืน 1');
        }
        else
          say('สวนพลาด · สูญเสียพลังโล่');
      }
      if (path === 1 && guard) {
        plan.energyGain = 1;
        say('สะสมพลังฝากเมือง 1');
      }
      break;
    case 'mage':
      if (path === 0 && cast) {
        state.runes = Math.min(3, (prior.runes ?? 0) + (prior.lastElement !== slot ? 1 : 0));
        state.lastElement = slot;
        if (option === 'release') {
          plan.bonus += (state.runes ?? 0) * 12;
          state.runes = 0;
          say('ระเบิดตราธาตุทั้งหมด');
        }
        else
          say(`เก็บตราธาตุ ${state.runes}/3`);
      }
      if (path === 1 && cast) {
        plan.power *= 0.55;
        plan.bonus = 0;
        delete plan.target.burn;
        delete plan.target.chill;
        plan.target.echo = { damage: 18 + player.level * 4 + (slot === 1 ? 8 : 0), turns: 1 };
        say('ประทับเวทเวลา · ระเบิดยกถัดไป ตั้งรับลดครึ่งหนึ่ง');
      }
      break;
    case 'ranger':
      if (path === 0 && cast && slot === 1 && opponentId !== undefined && player.ambushMark?.target === opponentId) {
        plan.target.snare = { turns: 1, potency: 16 };
        say('ซุ่มยิงเป้าหมายที่บ่วงระบุตัว');
      }
      if (path === 1 && player.cargo && guard) {
        plan.ward = 0.15;
        say('ตั้งแนวคุ้มกันสินค้า');
      }
      break;
    case 'berserker':
      if (path === 0) {
        if (prior.frenzy) {
          state.frenzy = Math.max(0, prior.frenzy - 1);
          plan.healFactor = 0;
          if (!guard) {
            plan.bonus += 12;
            say('คลุ้มคลั่ง · ฟันตามต่อ');
          }
        }
        if (cast && slot === 0) {
          state.frenzy = 2;
          plan.healFactor = 0;
          say('เปิดคลุ้มคลั่ง 2 ยก · รับการรักษาไม่ได้');
        }
        if (plan.healFactor === 0)
          plan.heal = 0;
      }
      if (path === 1) {
        plan.defer = 0.4;
        if (cast && slot === 1) {
          state.bleed = 0;
          plan.dot = Math.max(0, plan.dot - (prior.bleed ?? 0));
          say('ระบายห้ามเลือด · ล้างบาดแผลที่ค้าง');
        }
      }
      break;
    case 'paladin':
      if (path === 0) {
        state.vow = 0;
        if (prior.judgment) {
          delete state.judgment;
          if (opponent.type === prior.judgment) {
            state.conviction = Math.min(4, (prior.conviction ?? 0) + 2);
            say('พิพากษาถูกคำประกาศ · รับพลัง 2');
          }
          else
            say('คู่แข่งหลบคำประกาศ');
        }
        if (cast && slot === 0) {
          state.judgment = (option ?? 'attack') as FightChoice;
          say(`ประกาศพิพากษา ${FIGHT_NAMES[state.judgment]} ในยกถัดไป`);
        }
      }
      if (path === 1) {
        state.vow = 0;
        if (prior.oath) {
          const broken = prior.oath === 'mercy' ? choice.type === 'break' : guard;
          if (broken) {
            state.conviction = 0;
            state.oathRounds = 0;
            say('ผิดคำสัตย์ · เสียพรทั้งหมด');
          }
          else {
            state.oathRounds = (prior.oathRounds ?? 0) + 1;
            if (state.oathRounds >= 2) {
              state.conviction = Math.min(4, (state.conviction ?? 0) + 1);
              state.oathRounds = 0;
              plan.heal += 8;
              say('รักษาคำสัตย์ · สะสมพร');
            }
          }
        }
        if (cast && slot === 0 && !prior.oath) {
          state.oath = option === 'wrath' ? 'wrath' : 'mercy';
          state.oathRounds = 0;
          say('ประกาศคำสัตย์ของตน');
        }
      }
      break;
    case 'assassin':
      if (path === 0 && cast && slot === 0) {
        const formula = option === 'wither' ? 'wither' : 'toxin';
        const stacks = target.poison?.formula === formula ? Math.min(3, (target.poison.stacks ?? 0) + 1) : 1;
        plan.target.poison = { turns: 3, potency: formula === 'wither' ? 2 : 5, stacks, formula };
        say(`ปรุง${formula === 'wither' ? 'พิษลดการรักษา' : 'พิษเลือดไหล'}`);
      }
      if (path === 1) {
        if (opponent.type === 'break') {
          state.cloak = false;
          plan.ward = -0.25;
          say('ถูกเปิดเผยเงา · เสียโอกาสจู่โจม');
        }
        else if (prior.cloak && !guard) {
          plan.bonus += 24;
          state.cloak = false;
          say('จู่โจมจากเงา');
        }
        if ((guard || (cast && slot === 0)) && opponent.type !== 'break') {
          state.cloak = true;
          say('พรางตัว · ทลายการ์ดเปิดเผยได้');
        }
        if (cast && slot === 0) {
          delete plan.target.poison;
          plan.power *= 0.55;
        }
      }
      break;
    case 'monk':
      if (path === 0) {
        if (cast && slot === 1) {
          const sequence = prior.sequence?.join(',');
          if (sequence === 'attack,guard') {
            plan.cleanse = true;
            plan.dot = 0;
            plan.heal += 12;
            say('กระบวนชำระ · ล้างสถานะและคืนลมหายใจ');
          }
          if (sequence === 'guard,attack') {
            plan.bonus += 24;
            say('กระบวนจู่โจม · หมัดซ้อน');
          }
          if (sequence === 'skill,attack') {
            plan.target.chill = 1;
            say('กระบวนตัดลม · ลดพลังยกถัดไป');
          }
          state.sequence = [];
        }
        else
          state.sequence = [...(prior.sequence ?? []), choice.type].slice(-2);
      }
      if (path === 1 && (guard || (cast && slot === 0))) {
        if (opponent.type === option) {
          plan.bonus = 20;
          state.combo = Math.min(4, (state.combo ?? 0) + 1);
          say('อ่านทางสำเร็จ · สวนอัตโนมัติ');
        }
        else {
          plan.ward = -0.5;
          say('อ่านทางพลาด · เปิดช่องรับแรงปะทะ');
        }
      }
      break;
    case 'cleric':
      if (path === 1) {
        if (cast && slot === 0) {
          const count = [prior.burn, prior.poison, prior.snare, prior.chill, prior.curse, prior.echo, prior.hex].filter(Boolean).length;
          state.purity = Math.min(3, (prior.purity ?? 0) + count);
          say(`สะสมตราชำระ ${state.purity}/3`);
        }
        if (cast && slot === 1) {
          state.salvation = prior.salvation;
          state.salvationUsed = prior.salvationUsed;
          const count = prior.purity ?? 0;
          state.purity = 0;
          if (option === 'wrath')
            plan.bonus += count * 16;
          else
            plan.heal += count * 16;
          say(`ใช้ตราชำระ ${count} · ${option === 'wrath' ? 'พิพากษา' : 'รักษา'}`);
        }
      }
      break;
    case 'druid':
      if (path === 0) {
        state.nature = prior.nature ?? 3;
        if (guard)
          state.nature = Math.min(3, state.nature + 1);
        if (cast && state.form !== prior.form) {
          state.nature--;
          if (prior.form === 'bear' && state.form === 'wolf') {
            plan.target.snare = { turns: 1, potency: 12 };
            say('หมีต่อหมาป่า · ตะครุบบ่วง');
          }
          if (prior.form === 'wolf' && state.form === 'bear') {
            plan.cleanse = true;
            plan.dot = 0;
            say('หมาป่าต่อหมี · ชำระอาถรรพ์');
          }
        }
      }
      if (path === 1 && cast && (prior.growth ?? 0) > 0) {
        plan.heal += (prior.growth ?? 0) * 8;
        state.growth = 0;
        say('ใช้พลังเก็บเกี่ยว · รักษาร่างจำแลง');
      }
      break;
    case 'gunslinger':
      if (path === 0 && guard) {
        if (option === 'reload') {
          state.ammo = 3;
          state.aim = 0;
          delete state.aimBonus;
          say('รีโหลด · ยอมเสียศูนย์เล็ง');
        }
        else {
          state.ammo = prior.ammo ?? 3;
          state.aim = Math.min(3, (prior.aim ?? 0) + 1);
          state.aimBonus = Math.min(45, (prior.aimBonus ?? 0) + 15);
          say(`เก็บศูนย์เล็ง ${state.aim}/3 · กระสุนไม่เพิ่ม`);
        }
      }
      if (path === 1 && opponentId !== undefined && opponentId === player.pathTarget) {
        const read = (guard && (opponent.type === 'attack' || opponent.type === 'skill')) || (choice.type === 'attack' && opponent.type === 'break') || (choice.type === 'break' && opponent.type === 'guard');
        if (read) {
          state.ammo = Math.min(3, (state.ammo ?? 3) + 1);
          say('อ่านทางผู้มีค่าหัว · รีโหลด 1 นัด');
        }
      }
      break;
    case 'warlock':
      if (path === 0 && cast && slot === 0) {
        plan.target.hex = { forbidden: (option ?? 'attack') as FightChoice, turns: 3, potency: 8 };
        say(`คำสาปห้าม ${FIGHT_NAMES[plan.target.hex.forbidden]} · ฝืนใช้เสีย 8 HP`);
      }
      if (path === 0 && cast && slot === 1)
        plan.target.hex = undefined;
      if (path === 1) {
        if (cast) {
          state.pact = true;
          state.demonIntent = option === 'guard' ? 'guard' : 'attack';
          plan.cost = 0;
          plan.heal = 0;
          plan.bonus = 0;
          delete plan.target.curse;
          say('พันธสัญญา · สละเพดาน HP 20% ตลอดไฟต์');
        }
        if (state.pact)
          plan.hpCap = Math.floor(maxHp(player) * 0.8);
        if (prior.pact && prior.demonIntent === 'attack') {
          if (opponent.type === 'guard')
            say('คู่แข่งป้องกันอสูรโจมตี');
          else {
            plan.bonus += 16;
            say('อสูรโจมตีตามคำสั่ง');
          }
        }
        if (prior.pact && prior.demonIntent === 'guard') {
          if (opponent.type === 'break')
            say('อสูรถูกทลายการ์ด');
          else {
            plan.ward = 0.2;
            say('อสูรตั้งรับตามคำสั่ง');
          }
        }
      }
      break;
  }
}
export function pathCombatSummary(player: Player, state: JobCombatState) {
  const path = playerJobPath(player);
  if (!path)
    return '';
  return [path.name, state.runes && `ตราธาตุ ${state.runes}/3`, state.frenzy && `คลุ้มคลั่ง ${state.frenzy} ยก`, state.bleed && `บาดแผลค้าง ${state.bleed}`, state.judgment && `คำประกาศ ${FIGHT_NAMES[state.judgment]}`, state.oath && `สัตย์${state.oath === 'mercy' ? 'เมตตา' : 'ห้าวหาญ'}`, state.cloak && 'พรางตัว', state.sequence?.length && `กระบวน ${state.sequence.map(command => FIGHT_NAMES[command]).join(' → ')}`, state.purity && `ตราชำระ ${state.purity}/3`, state.nature !== undefined && `ธรรมชาติ ${state.nature}/3`, state.growth && `พลังเก็บเกี่ยว ${state.growth}`, state.pact && `เพดาน HP 80% · อสูร ${state.demonIntent === 'guard' ? 'ตั้งรับ' : 'โจมตี'} ยกถัดไป`].filter(Boolean).join(' · ');
}
