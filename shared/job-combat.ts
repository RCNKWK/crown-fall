import type { Battle, BattleChoice, JobCombatState, Player, SkillSlot } from "./types.ts";
import { maxHp } from "./player-stats.ts";
import { applyPathCombat, pathCombatSummary, pathSkillUnavailable, FIGHT_NAMES } from "./path-combat.ts";
import { skillRank } from "./skills.ts";
// State belongs to this encounter and survives its turn-boundary suspension.
export function jobState(battle: Battle, id?: string): JobCombatState {
  if (id === undefined)
    return battle.enemyJobState ?? {};
  return battle.jobStates && Object.hasOwn(battle.jobStates, id) ? battle.jobStates[id] : {};
}
export function saveJobState(battle: Battle, id: string | undefined, state: JobCombatState) {
  if (id === undefined) {
    battle.enemyJobState = state;
    return;
  }
  battle.jobStates ??= {};
  Object.defineProperty(battle.jobStates, id, { value: state, enumerable: true, writable: true, configurable: true });
}
export function jobSkillUnavailable(player: Player, battle: Battle, slot: SkillSlot) {
  const state = jobState(battle, player.id);
  const pathBlocked=pathSkillUnavailable(player,state,slot);
  if (pathBlocked) return pathBlocked;
  if (player.cooldown > 0)
    return `พักสกิลเดิมอีก ${player.cooldown} ยก`;
  if ((state.recovery?.[slot] ?? 0) > 0)
    return "พักท่านี้ 1 ยก · ใช้อีกท่าหรือคำสั่งปกติ";
  if (player.job === "gunslinger" && (state.ammo ?? 3) < (slot === 0 ? 1 : 2))
    return `กระสุนไม่พอ · ป้องกันเพื่อรีโหลด 3 นัด`;
  if (player.job === "cleric" && slot === 1 && player.jobPath !== 1 && state.salvationUsed)
    return "ใช้พรคืนชีพแล้วในการต่อสู้นี้";
  return undefined;
}
export interface JobActionPlan {
  state: JobCombatState;
  target: Partial<JobCombatState>;
  power: number;
  bonus: number;
  heal: number;
  cost: number;
  ward: number;
  reflect: number;
  dot: number;
  cleanse: boolean;
  messages: string[];
  energyGain: number;
  healFactor: number;
  hpCap?: number;
  defer: number;
}
export function beginJobPlan(prior: JobCombatState, choice: BattleChoice, name: string): JobActionPlan {
  const state = structuredClone(prior);
  state.recovery = [0, 0];
  const plan: JobActionPlan = { state, target: {}, power: choice.type === "guard" ? 0 : 1,
    bonus: 0, heal: 0, cost: 0, ward: 0, reflect: 0, dot: 0, cleanse: false, messages: [], energyGain:0,healFactor:prior.poison?.formula === "wither" ? 0.5 : 1,defer:0 };
  const guard = choice.type === "guard";
  for (const key of ["burn", "poison"] as const) {
    const effect = prior[key];
    if (!effect)
      continue;
    plan.dot += effect.potency * (effect.stacks ?? 1);
    const turns = effect.turns - (guard ? 2 : 1);
    if (turns > 0)
      state[key] = { ...effect, turns };
    else
      delete state[key];
  }
  if (plan.dot)
    plan.messages.push(`${name} · รับไฟ/พิษ ${plan.dot} · ป้องกันช่วยลดอายุสถานะ`);
  if (prior.bleed) { plan.dot+=prior.bleed;delete state.bleed;plan.messages.push(`${name} · บาดแผลค้าง ${prior.bleed}`); }
  if (prior.echo) {
    const turns=prior.echo.turns-1;
    if (turns<=0) {plan.dot+=Math.round(prior.echo.damage*(guard?0.5:1));delete state.echo;plan.messages.push(`${name} · เวทเวลาระเบิด${guard?" · ป้องกันลดครึ่งหนึ่ง":""}`);}
    else state.echo={...prior.echo,turns};
  }
  if (prior.hex) {
    if(choice.type===prior.hex.forbidden){plan.dot+=prior.hex.potency;plan.messages.push(`${name} · ฝืนคำสาป เสีย ${prior.hex.potency} HP`);}
    if(prior.hex.turns>1)state.hex={...prior.hex,turns:prior.hex.turns-1};else delete state.hex;
  }
  if (prior.chill) {
    plan.power *= 0.7;
    delete state.chill;
    plan.messages.push(`${name} · ความเย็นลดพลังโจมตียกนี้`);
  }
  if (prior.snare) {
    delete state.snare;
    if (guard)
      plan.messages.push(`${name} · ปลดกับดักด้วยการตั้งรับ`);
    else {
      plan.dot += prior.snare.potency;
      plan.power *= 0.75;
      plan.messages.push(`${name} · กับดักทำงาน · เสียจังหวะโจมตี`);
    }
  }
  return plan;
}
export function planJobAction(player: Player, choice: BattleChoice, prior: JobCombatState, target: JobCombatState, opponent: BattleChoice, opponentId?: string): JobActionPlan {
  const cleansing = choice.type === "skill" && ((player.job === "cleric" && (choice.skill ?? 0) === 0) ||
    (player.job === "monk" && player.jobPath===0 && choice.skill===1 && prior.sequence?.join(',')==='attack,guard') ||
    (player.job === "druid" && player.jobPath===0 && choice.skill===0 && prior.form==='wolf'));
  const statusPrior = cleansing ? { ...prior, burn: undefined, poison: undefined, chill: undefined, snare: undefined, curse: 0,echo:undefined,hex:undefined,bleed:undefined } : prior;
  const plan = beginJobPlan(statusPrior, choice, player.name);
  const state = plan.state;
  const guard = choice.type === "guard";
  const cast = choice.type === "skill";
  const slot = choice.skill ?? 0;
  const rank = cast ? skillRank(player, slot) : 1;
  const say = (message: string) => plan.messages.push(`${player.name} · ${message}`);
  if (cast)
    state.recovery![slot] = 1;
  switch (player.job) {
    case "knight": {
      if (guard)
        state.resolve = Math.min(3, (prior.resolve ?? 0) + 1);
      if (cast && slot === 0) {
        plan.bonus = (prior.resolve ?? 0) * (10 + rank * 3);
        state.resolve = 0;
        say(`ปลดพลังโล่ ${prior.resolve ?? 0} ขั้น`);
      }
      if (cast && slot === 1) {
        plan.reflect = 0.35 + rank * 0.1;
        plan.ward = 0.25;
        say("โล่สะท้อนพร้อมรับแรงปะทะยกนี้");
      }
      break;
    }
    case "mage":
      if (cast && slot === 0) {
        plan.target.burn = { turns: 2, potency: 4 + rank * 2 };
        say("จุดไฟ 2 ยก · ตามด้วยน้ำแข็งเพื่อระเบิดไอน้ำ");
      }
      if (cast && slot === 1) {
        plan.target.chill = 1;
        if (target.burn) {
          plan.bonus = target.burn.potency * 2 + rank * 5;
          plan.target.burn = undefined;
          say("ระเบิดไอน้ำ · ดับไฟและเพิ่มแรงปะทะ");
        }
        else
          say("แช่เย็น · ลดพลังโจมตียกถัดไป");
      }
      break;
    case "ranger":
      if (cast && slot === 0) {
        plan.target.snare = { turns: 1, potency: 8 + rank * 4 };
        say("วางบ่วง · คู่ต่อสู้ป้องกันเพื่อปลดได้");
      }
      if (cast && slot === 1) {
        if (target.snare) {
          plan.bonus = 18 + rank * 6;
          plan.target.snare = undefined;
          say("ซุ่มโจมตีเป้าหมายติดบ่วง");
        }
        else {
          plan.target.snare = { turns: 1, potency: 6 + rank * 3 };
          say("ซุ่มยิงและเตรียมบ่วงทางหนี");
        }
      }
      break;
    case "berserker":
      if (cast && slot === 0) {
        plan.cost = Math.min(player.hp - 1, Math.ceil(maxHp(player) * 0.08));
        plan.bonus = plan.cost + rank * 3;
        state.fury = Math.min(5, (prior.fury ?? 0) + 1);
        say("สละเลือดปลุกความเดือด");
      }
      if (cast && slot === 1) {
        plan.heal = (prior.fury ?? 0) * (7 + rank * 2);
        plan.bonus = (prior.fury ?? 0) * 3;
        state.fury = 0;
        say(`ระบายโทสะ ${prior.fury ?? 0} ขั้น · ฟื้น ${plan.heal} HP`);
      }
      break;
    case "paladin":
      if (player.jobPath === undefined && prior.vow) {
        state.vow = prior.vow - 1;
        if (guard && (opponent.type === "attack" || opponent.type === "skill")) {
          state.conviction = Math.min(4, (prior.conviction ?? 0) + 2);
          state.vow = 0;
          say("คำสัตย์สำเร็จ · ได้ศรัทธาพิพากษา 2 ขั้น");
        }
      }
      if (cast && slot === 0) {
        if (player.jobPath === undefined) state.vow = 2;
        plan.ward = 0.25;
        if (player.jobPath === undefined) say("ประกาศคำสัตย์ · ป้องกันการโจมตีภายใน 2 ยก");
      }
      if (cast && slot === 1) {
        plan.bonus = (prior.conviction ?? 0) * (9 + rank * 3);
        plan.heal = (prior.conviction ?? 0) * 6;
        state.conviction = 0;
        say(`พิพากษาด้วยคำสัตย์ ${prior.conviction ?? 0} ขั้น`);
      }
      break;
    case "assassin":
      if (cast && slot === 0) {
        plan.target.poison = { turns: 3, potency: 3 + rank, stacks: Math.min(3, (target.poison?.stacks ?? 0) + 1) };
        say("เคลือบพิษ · ซ้อนสูงสุด 3 ชั้น");
      }
      if (cast && slot === 1) {
        plan.bonus = (target.poison?.stacks ?? 0) * (14 + rank * 4);
        plan.target.poison = undefined;
        say(`ปิดบัญชี · ใช้พิษ ${target.poison?.stacks ?? 0} ชั้น`);
      }
      break;
    case "monk":
      if (choice.type === "attack" || guard) {
        state.combo = prior.previous && prior.previous !== choice.type ? Math.min(4, (prior.combo ?? 0) + 1) : 1;
        state.previous = choice.type;
        plan.power *= 1 + (state.combo ?? 0) * 0.08;
      }
      if (cast && slot === 0) {
        state.combo = Math.min(4, (prior.combo ?? 0) + 1);
        plan.ward = 0.25;
        say("เปิดกระบวนท่า · เพิ่มคอมโบ 1");
      }
      if (cast && slot === 1) {
        plan.bonus = (prior.combo ?? 0) * (8 + rank * 3);
        state.combo = 0;
        delete state.previous;
        say(`ปลดคอมโบ ${prior.combo ?? 0} ขั้น`);
      }
      break;
    case "cleric":
      if (guard)
        state.faith = Math.min(3, (prior.faith ?? 0) + 1);
      if (cast && slot === 0) {
        plan.heal = 12 + rank * 4 + (prior.faith ?? 0) * 8;
        state.faith = 0;
        plan.cleanse = true;
        plan.dot = 0;
        say("ชำระไฟ พิษ ความเย็น และกับดัก · ฟื้นพลังด้วยศรัทธา");
      }
      if (cast && slot === 1 && player.jobPath !== 1) {
        state.salvation = true;
        state.salvationUsed = true;
        say("พรคืนชีพพร้อม · รอดตายหนึ่งครั้งด้วย 20% HP");
      }
      break;
    case "druid":
      if (cast) {
        state.form = slot === 0 ? "bear" : "wolf";
        say(`แปลงร่าง${slot === 0 ? "หมี · รับแรงปะทะลดลง" : "หมาป่า · โจมตีแรงและดูดเลือด"}`);
      }
      if (state.form === "bear")
        plan.ward = 0.3;
      if (state.form === "wolf")
        plan.power *= 1.3;
      break;
    case "gunslinger": {
      state.ammo = prior.ammo ?? 3;
      if (guard) {
        state.ammo = 3;
        state.aim = 1;
        state.aimBonus = 15;
        say("รีโหลดเต็ม 3 นัด · เล็งพร้อม");
      }
      else {
        const spent = cast && slot === 1 ? 2 : 1;
        if (state.ammo >= spent) {
          state.ammo -= spent;
          plan.bonus = prior.aim ? prior.aimBonus ?? 15 : 0;
          state.aim = 0;
          delete state.aimBonus;
          if (cast && slot === 0) {
            state.aim = 1;
            state.aimBonus = 12 + rank * 3;
            say("ยิงประคองศูนย์ · เล็งให้นัดถัดไป");
          }
          if (cast && slot === 1) {
            plan.bonus += 10 + rank * 5;
            say("ยิงดับเบิล · ใช้กระสุน 2 นัด");
          }
        }
        else {
          plan.power *= 0.45;
          say("กระสุนหมด · ใช้ด้ามปืนและป้องกันเพื่อรีโหลด");
        }
      }
      break;
    }
    case "warlock":
      if (cast && slot === 0) {
        plan.cost = Math.min(player.hp - 1, 6 + rank * 2);
        plan.target.curse = Math.min(3, (target.curse ?? 0) + 1);
        plan.bonus = rank * 3;
        if (player.jobPath !== 1) say("สังเวยเลือด · สะสมตราคำสาป");
      }
      if (cast && slot === 1) {
        const stacks = target.curse ?? 0;
        plan.bonus = stacks * (12 + rank * 4);
        plan.heal = stacks * (9 + rank * 3);
        plan.target.curse = 0;
        if (player.jobPath !== 1) say(`ระเบิดคำสาป ${stacks} ตรา · ดูดพลังชีวิต`);
      }
      break;
  }
  applyPathCombat(player,choice,prior,target,opponent,plan,opponentId);
  return plan;
}
export function finishJobStates(battle: Battle, player: Player, targetId: string | undefined, plan: JobActionPlan, rivalPlan?: JobActionPlan) {
  const target = rivalPlan?.state ?? structuredClone(jobState(battle, targetId));
  Object.assign(target, plan.target);
  if (rivalPlan)
    Object.assign(plan.state, rivalPlan.target);
  for (const state of [plan.state, target]) {
    const cleansing = state === plan.state ? plan.cleanse : rivalPlan?.cleanse;
    if (cleansing) {
      delete state.burn;
      delete state.poison;
      delete state.snare;
      delete state.chill;
      state.curse = 0;
      delete state.echo;delete state.hex;delete state.bleed;
    }
  }
  saveJobState(battle, player.id, plan.state);
  saveJobState(battle, targetId, target);
}
export function jobCombatSummary(player: Player, battle: Battle) {
  const s = jobState(battle, player.id);
  const resources: Record<Player["job"], string> = {
    knight: `พลังโล่ ${s.resolve ?? 0}/3 · ป้องกันเพื่อสะสม`,
    mage: "ไฟ → น้ำแข็ง = ระเบิดไอน้ำ · น้ำแข็งลดพลังศัตรูยกถัดไป",
    ranger: "บ่วงทำงานเมื่อศัตรูโจมตี · ศัตรูป้องกันเพื่อปลดได้",
    berserker: `ความเดือด ${s.fury ?? 0}/5 · รับดาเมจเพื่อสะสม`,
    paladin: `คำสัตย์ ${s.vow ?? 0} ยก · พลังพิพากษา ${s.conviction ?? 0}/4`,
    assassin: "พิษซ้อน 3 ชั้น · ปิดบัญชีใช้พิษทั้งหมด",
    monk: `คอมโบ ${s.combo ?? 0}/4 · สลับโจมตีกับป้องกันเพื่อสะสม`,
    cleric: `ศรัทธา ${s.faith ?? 0}/3 · ${s.salvation ? "พรคืนชีพพร้อม" : s.salvationUsed ? "ใช้พรคืนชีพแล้ว" : "ป้องกันเพื่อสะสมศรัทธา"}`,
    druid: `ร่าง${s.form === "bear" ? "หมี · รับดาเมจลด 30%" : s.form === "wolf" ? "หมาป่า · ตีแรงและดูดเลือด" : "มนุษย์ · เลือกสกิลเพื่อแปลงร่าง"}`,
    gunslinger: `กระสุน ${s.ammo ?? 3}/3 · ${s.aim ? "เล็งพร้อม" : "ป้องกันเพื่อรีโหลดและเล็ง"}`,
    warlock: "สังเวย HP เพื่อสะสมคำสาป 3 ตรา · ระเบิดเพื่อดูดเลือด",
  };
  return [resources[player.job], pathCombatSummary(player,s), jobStatusSummary(s)].filter(Boolean).join(" · ");
}
export function jobStatusSummary(s: JobCombatState) {
  return [s.burn && `ติดไฟ ${s.burn.turns} ยก / ${s.burn.potency} ดาเมจ`,
    s.poison && `พิษ ${s.poison.stacks ?? 1} ชั้น / ${s.poison.turns} ยก`,
    s.snare && "ติดบ่วง · ป้องกันเพื่อปลด", s.chill && "ติดเย็น · โจมตีลดลงยกถัดไป",
    s.curse && `คำสาป ${s.curse} ตรา`,s.echo && `เวทเวลาจะระเบิด ${s.echo.damage} · ตั้งรับลดครึ่งหนึ่ง`,s.hex && `ห้าม ${FIGHT_NAMES[s.hex.forbidden]} อีก ${s.hex.turns} ยก · ฝืนเสีย ${s.hex.potency} HP`,s.poison?.formula==="wither" && "การรักษาลด 50%"].filter(Boolean).join(" · ");
}
