import {test} from "node:test";
import assert from "node:assert/strict";
import {createGame,act,advanceTimeout} from "../shared/rules.ts";
const setup = () => createGame([
  {id:"a",name:"Alice",job:"knight",bot:false},
  {id:"b",name:"Bob",job:"mage",bot:false},
],1000,()=>0);
const action = (game:ReturnType<typeof setup>, id:string, value:Parameters<typeof act>[2], now=1010) => act(game,id,value,now,()=>0);
function duel(game:ReturnType<typeof setup>) {
  game.players[0].pos=game.players[1].pos=1;
  game.phase="encounter";
  action(game,"a",{type:"challenge",target:"b"});
}
test("PvP waits beyond both clocks and resolves only when both choices arrive",()=>{
  const game=setup();duel(game);
  action(game,"a",{type:"fight",choice:"guard"});
  const later=game.deadline+500000;
  advanceTimeout(game,later,()=>0);
  assert.equal(game.phase,"combat");
  assert.equal(game.battle!.choices.a.type,"guard");
  assert.equal(game.battle!.exchange,0);
  action(game,"b",{type:"fight",choice:"guard"},later);
  assert.equal(game.battle!.exchange,1);
  assert.equal(game.lastExchange!.attacker.damage,0);
});
test("unfinished PvE resumes without a roll and retains prepared power and enemy HP",()=>{
  const game=setup();game.players[0].pos=1;game.phase="encounter";
  action(game,"a",{type:"challenge"});
  for(let index=0;index<3;index++)action(game,"a",{type:"fight",choice:"guard"});
  const hp=game.players[0].hp;
  assert.equal(game.phase,"end");
  action(game,"a",{type:"end"});game.phase="end";action(game,"b",{type:"end"});
  assert.equal(game.phase,"combat");assert.equal(game.players[0].hp,hp);
  assert.equal(game.battle!.kind,"town");assert.equal(game.battle!.exchange,3);assert.equal(game.battle!.segmentExchanges,0);
  assert.equal(game.battle!.prepared?.a,true);
  assert.throws(()=>action(game,"a",{type:"roll"}));
});
test("unfinished PvP resumes on the defender's turn and extends paused clocks once",()=>{
  const game=setup();duel(game);
  const ends=game.turnEnds, deadline=game.deadline;
  for(let index=0;index<3;index++){
    action(game,"a",{type:"fight",choice:"guard"},2000+index*1000);
    action(game,"b",{type:"fight",choice:"guard"},2500+index*1000);
  }
  assert.equal(game.phase,"end");
  assert.equal(game.turnEnds,ends+4500-1010);
  assert.equal(game.deadline,deadline+4500-1010);
  action(game,"a",{type:"end"},4600);
  assert.equal(game.turn,1);assert.equal(game.phase,"combat");
  assert.equal(game.battle!.target,"a");assert.deepEqual(game.battle!.choices,{});
  assert.equal(game.battle!.name,"Alice");
  assert.throws(()=>action(game,"b",{type:"roll"},4700));
});
test("a shared enemy defeated by another player releases the pending fight",()=>{
  const game=setup();game.players[0].pos=1;game.phase="encounter";
  action(game,"a",{type:"challenge"});action(game,"a",{type:"fight",choice:"attack"});
  action(game,"a",{type:"retreat"});
  assert.equal(game.pendingBattles?.length,1);
  action(game,"a",{type:"end"});
  delete game.wounded[1];game.towns[1]={owner:"b",level:1};
  game.phase="end";action(game,"b",{type:"end"});
  assert.equal(game.phase,"roll");assert.equal(game.battle,undefined);
});
test("bot bounty selection skips a rival committed to a pending fight",async()=>{
  const {autoAction}=await import("../shared/rules.ts");
  const game=setup();game.players[0].pos=1;game.phase="encounter";
  action(game,"a",{type:"challenge"});action(game,"a",{type:"fight",choice:"guard"});
  action(game,"a",{type:"retreat"});action(game,"a",{type:"end"});
  const bot=game.players[1];bot.pos=1;bot.bot=true;
  bot.comebackContract={kind:"bounty",target:"a",expiresRound:5};
  game.phase="encounter";
  assert.doesNotThrow(()=>autoAction(game,1020,()=>0));
  assert.notEqual(game.battle?.kind,"pvp");
});
test("guard-only PvE pauses preserve the enemy tier across a world round",()=>{
  const game=setup();game.round=5;game.players[0].pos=3;game.phase="encounter";
  action(game,"a",{type:"challenge"});const initial=structuredClone(game.battle!);
  for(let index=0;index<3;index++)action(game,"a",{type:"fight",choice:"guard"});
  action(game,"a",{type:"end"});game.phase="end";action(game,"b",{type:"end"});
  assert.equal(game.round,6);assert.equal(game.phase,"combat");
  for(const key of ["name","art","hp","maxHp","attack","defense"] as const)
    assert.equal(game.battle![key],initial[key],key);
});
test("killing a shared enemy clears old commitments before another enemy spawns",()=>{
  const game=createGame([
    {id:"a",name:"A",job:"knight",bot:false},
    {id:"b",name:"B",job:"knight",bot:false},
    {id:"c",name:"C",job:"knight",bot:false},
  ],1000,()=>0);
  game.players.forEach(player=>player.pos=3);
  game.phase="encounter";action(game,"a",{type:"challenge"});
  action(game,"a",{type:"fight",choice:"attack"});action(game,"a",{type:"retreat"});
  action(game,"a",{type:"end"});game.phase="encounter";game.players[1].weapon=10;
  action(game,"b",{type:"challenge"});action(game,"b",{type:"fight",choice:"attack"});
  assert.equal(game.pendingBattles?.some(saved=>saved.player==="a"),false);
  action(game,"b",{type:"end"});game.phase="encounter";
  action(game,"c",{type:"challenge"});action(game,"c",{type:"fight",choice:"attack"});
  action(game,"c",{type:"retreat"});action(game,"c",{type:"end"});
  assert.equal(game.turn,0);assert.equal(game.phase,"roll");
});
test("a city invasion releases pending fights with the replaced guardian",async()=>{
  const {resolveWorldEvent}=await import("../shared/world-events.ts");
  const game=setup();game.players[0].pos=1;game.phase="encounter";
  action(game,"a",{type:"challenge"});action(game,"a",{type:"fight",choice:"guard"});
  action(game,"a",{type:"retreat"});assert.equal(game.pendingBattles?.length,1);
  game.round=4;game.worldForecast={round:4,type:"invasion",node:1};
  resolveWorldEvent(game,()=>0);
  assert.equal(game.pendingBattles?.length,0);assert.equal(game.cityBoss?.node,1);
});
test("resumed PvP rejects a delayed command from an earlier turn segment",()=>{
  const game=setup();duel(game);
  for(let index=0;index<3;index++){
    action(game,"a",{type:"fight",choice:"guard",exchange:index});
    action(game,"b",{type:"fight",choice:"guard",exchange:index});
  }
  action(game,"a",{type:"end"});
  const before=structuredClone(game);
  assert.throws(()=>action(game,"b",{type:"fight",choice:"attack",exchange:0}));
  assert.deepEqual(game,before);
  for(let exchange=3;exchange<6;exchange++){
    action(game,"b",{type:"fight",choice:"guard",exchange});
    action(game,"a",{type:"fight",choice:"guard",exchange});
  }
  assert.equal(game.phase,"end");assert.equal(game.pendingBattles?.length,1);
});
