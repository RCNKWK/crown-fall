import {test} from "node:test";
import assert from "node:assert/strict";
import {createGame} from "../shared/rules.ts";
import {destinationFactsMarkup,tileInspectionMarkup,bagMarkup} from "../client/src/readability.ts";
const setup=()=>createGame([
 {id:"a",name:"Alice",job:"knight",bot:false},
 {id:"b",name:"<img onerror=x>",job:"mage",bot:false},
],1000);

test("destination facts separate encounter, reward and actual route risks",()=>{
 const g=setup();g.players[0].pos=2;g.dice=3;
 g.traps=[{node:33,by:"b",expiresRound:3}];
 const first=destinationFactsMarkup(g,g.players[0],35,[32,33,35]);
 for(const label of ["จะเจออะไร","ได้อะไร","เสี่ยงอะไร","12 HP","25 HP","280"])
  assert.ok(first.includes(label),label);
 assert.doesNotMatch(first,/<img/);
 const second=destinationFactsMarkup(g,g.players[0],35,[32,34,35]);
 assert.doesNotMatch(second,/25 HP/);
});

test("tile inspection provides ownership and quotes without spend or movement actions",()=>{
 const g=setup();g.towns[25]={owner:"b",level:3};
 const markup=tileInspectionMarkup(g,g.players[0],25);
 assert.match(markup,/โรงตีเหล็ก/);assert.match(markup,/135/);
 assert.match(markup,/Lv.3/);assert.doesNotMatch(markup,/<img/);
 assert.doesNotMatch(markup,/data-cmd="(?:town-service|confirm-move|move)"/);
 g.phase="move";g.destinations=[25];g.dice=6;
 assert.match(tileInspectionMarkup(g,g.players[0],25),/data-cmd="inspect-destination"/);
 g.turn=1;
 assert.doesNotMatch(tileInspectionMarkup(g,g.players[0],25),/data-cmd="inspect-destination"/);
});

test("readable bag exposes descriptions and disables unavailable item actions",()=>{
 const g=setup();const p=g.players[0];p.items=["potion","ward","heist"];
 let markup=bagMarkup(g,p);
 assert.match(markup,/ยาฟื้นพลัง/);assert.match(markup,/data-item="ward"/);
 assert.equal((markup.match(/ disabled/g)??[]).length,2);
 p.hp=50;g.towns[1]={owner:"b",level:1};
 markup=bagMarkup(g,p);assert.equal((markup.match(/ disabled/g)??[]).length,0);
 g.usedItem=true;assert.equal((bagMarkup(g,p).match(/ disabled/g)??[]).length,3);
 p.items=[];assert.match(bagMarkup(g,p),/กระเป๋าว่าง/);
});

test("inspection labels the owner discount from town ownership",()=>{
 const g=setup();const player=g.players[0];
 g.towns[25]={owner:"b",level:1};player.coins=0;
 assert.doesNotMatch(tileInspectionMarkup(g,player,25),/ส่วนลดเจ้าของเมือง 50%/);
 g.towns[25].owner=player.id;
 assert.match(tileInspectionMarkup(g,player,25),/ส่วนลดเจ้าของเมือง 50%/);
});
