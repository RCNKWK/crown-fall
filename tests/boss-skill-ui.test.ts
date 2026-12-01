import {test} from "node:test";
import assert from "node:assert/strict";
import {createGame} from "../shared/rules.ts";
import {JOB_IDS,type CombatFighter} from "../shared/types.ts";
import {bossReadinessMarkup,skillEffectMarkup,SKILL_EFFECTS} from "../client/src/boss-combat-ui.ts";
test("boss checklist follows eligibility and identifies missing level and sigil",()=>{
 const game=createGame([{id:"a",name:"A",job:"knight",bot:false},{id:"b",name:"B",job:"mage",bot:false}],1000);
 const player=game.players[0];player.sigils=0;
 let markup=bossReadinessMarkup(game,player);
 assert.match(markup,/ขาดเลเวล/);assert.match(markup,/ขาดตราผู้ท้าชิง/);assert.match(markup,/ชนะมอนสเตอร์ 0\/3/);
 player.level=3;player.sigils=1;
 markup=bossReadinessMarkup(game,player);
 assert.match(markup,/เงื่อนไขครบ/);assert.doesNotMatch(markup,/ขาดตราผู้ท้าชิง|ขาดเลเวล/);
 assert.match(markup,/แนะนำเพื่อเตรียมตัว/);assert.match(markup,/ช่อง 36/);
 delete player.sigils;
 assert.match(bossReadinessMarkup(game,player),/เงื่อนไขครบ/);
});
test("every job has its own confirmed skill effect and ordinary actions reveal none",()=>{
 const fighter:CombatFighter={name:"<img onerror=x>",hpBefore:100,hpAfter:90,maxHp:100,damage:10,choice:"skill",skillName:"<test>"};
 assert.equal(Object.keys(SKILL_EFFECTS).length,JOB_IDS.length);
 const themes=new Set();
 for(const job of JOB_IDS){
  const markup=skillEffectMarkup({...fighter,job});
  assert.ok(markup.includes(`data-job="${job}"`));
  assert.doesNotMatch(markup,/<test>|<img/);
  themes.add(SKILL_EFFECTS[job].motif);
  assert.equal(skillEffectMarkup({...fighter,job,choice:"attack"}),"");
 }
 assert.equal(themes.size,JOB_IDS.length);
 assert.equal(skillEffectMarkup(fighter),"");
});
