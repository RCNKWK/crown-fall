import {test} from "node:test";
import assert from "node:assert/strict";
import {createGame,act,advanceTimeout} from "../shared/rules.ts";
import {TURN_MS} from "../shared/types.ts";
const setup=()=>createGame([
  {id:"a",name:"Alice",job:"knight",bot:false},
  {id:"b",name:"Bob",job:"mage",bot:false},
],1000);

test("each new turn has a full two-minute allowance",()=>{
  const game=setup();
  assert.equal(TURN_MS,120000);
  assert.equal(game.turnEnds,121000);
  game.phase="end";
  act(game,"a",{type:"end"},2000,()=>0.5);
  assert.equal(game.turn,1);
  assert.equal(game.turnEnds,122000);
});

test("the old 35-second boundary no longer expires a turn",()=>{
  const game=setup();
  advanceTimeout(game,36000,()=>0.5);
  assert.equal(game.turn,0);
  assert.equal(game.phase,"roll");
  assert.equal(game.revision,0);
  advanceTimeout(game,121000,()=>0.5);
  assert.equal(game.turn,1);
  assert.equal(game.turnEnds,241000);
});
