import {MAP,DISTRICTS,TOWN_LANDMARKS} from "../../shared/map.ts";
import {pveOpponent,cityEncounter,canChallengeBoss} from "../../shared/encounters.ts";
import {townToll} from "../../shared/gear.ts";
import {routeAmbush,INNER_ROAD_DAMAGE} from "../../shared/regions.ts";
import {townServiceOptions} from "../../shared/town-services.ts";
import {treasureTable} from "../../shared/treasure.ts";
import {prankTargets} from "../../shared/sabotage.ts";
import {ITEMS,type Game,type Player,type Item} from "../../shared/types.ts";
import {maxHp} from "../../shared/player-stats.ts";
import {routeDanger} from "./gameplay.ts";
import {escapeHtml as esc,icon} from "./ui.ts";

export function destinationFactsMarkup(game:Game,player:Player,node:number,path?:number[]){
 const tile=MAP[node];const town=game.towns[node];
 const owner=game.players.find(p=>p.id===town?.owner);
 const invaded=game.cityBoss?.node===node;
 const risks:string[]=[];
 let encounter=tile.name,reward="เลือกสิ่งที่ต้องการเมื่อถึงช่อง";
 if(tile.kind==="forest" || tile.kind==="boss" || (tile.kind==="town"&&town?.owner!==player.id)){
  const kind=tile.kind==="forest"?"monster":tile.kind==="boss"?"boss":cityEncounter(game,node);
  const foe=pveOpponent(game,kind,node);
  encounter=`${foe.name} · HP ${foe.hp}/${foe.maxHp}`;
  reward=kind==="boss"?"โค่นบอสเพื่อชนะเกม":`${foe.coins} เหรียญ + ${foe.xp} XP${tile.kind==="town"?" · ยึดเมือง":""}`;
  risks.push(`พลังโจมตี ${foe.attack} · เกราะ ${foe.defense}`);
  if(kind==="boss"&&!canChallengeBoss(player))risks.push("ต้องเลเวล 3 และมีตราผู้ท้าชิงก่อนท้าบอส");
  if(kind==="monster"&&tile.district===2)risks.push("ถูกโจมตีแล้วติดชะลอ 1 ก้าวในเทิร์นถัดไป");
 }else if(tile.kind==="town"){
  encounter=`เมืองของคุณ · Lv.${town.level}`;
  reward="ใช้บริการลด 50% หรืออัปเกรดเมือง";
 }else if(tile.kind==="shop"){
  encounter="ร้านพเนจร";reward="ซื้ออุปกรณ์ เครื่องรางและไอเทม";
 }else if(tile.kind==="castle"||tile.kind==="heal"){
  encounter="จุดพักฟื้น";reward=`ฟื้น HP เต็ม ${maxHp(player)}`;
 }else if(tile.kind==="treasure"){
  const table=treasureTable(node);
  encounter="วงล้อสมบัติ";reward=`ลุ้นสูงสุด ${table[0].contents.coins} เหรียญ + ไอเทม`;
  risks.push(`กับดักสูงสุด ${table[4].contents.damage} HP หรือคำสาปลดก้าว ${table[5].contents.slow}`);
 }else if(tile.kind==="event"){
  encounter="เหตุการณ์โชคชะตา";reward="สุ่มเงิน XP ไอเทมหรือการฟื้นฟู";
  risks.push("ผลสุ่มอาจเสีย HP หรือเงิน");
 }
 if(owner&&owner.id!==player.id&&!invaded)risks.push(`ค่าผ่านทาง ${Math.min(player.coins,townToll(player,town.level))} เหรียญ · เจ้าของ ${owner.name}`);
 if(path){
  if(routeAmbush(player.pos,path))risks.push(`ด่านสะพานอสูร เสียสูงสุด ${INNER_ROAD_DAMAGE} HP หนึ่งครั้ง`);
  const danger=routeDanger(game,player,path);if(danger)risks.push(danger);
 }
 const facts=[{label:"จะเจออะไร",value:encounter,glyph:"town",kind:"encounter"},
  {label:"ได้อะไร",value:reward,glyph:"coin",kind:"reward"},
  {label:"เสี่ยงอะไร",value:risks.join(" · ")||"ไม่มีด่านอสูรหรือค่าผ่านทางที่ต้องจ่าย",glyph:"shield",kind:"risk"}];
 return `<div class="destination-facts">${facts.map(fact=>`<div class="destination-fact ${fact.kind}"><span>${icon(fact.glyph)}${fact.label}</span><p>${esc(fact.value)}</p></div>`).join("")}</div>`;
}

export function tileInspectionMarkup(game:Game,player:Player,node:number){
 const tile=MAP[node];const town=game.towns[node];
 const owner=game.players.find(p=>p.id===town?.owner);
 const invaded=game.cityBoss?.node===node;
 const options=townServiceOptions(game,player,node);
 const selectable=game.phase==="move"&&game.players[game.turn].id===player.id&&game.destinations.includes(node);
 return `<div class="tile-inspection"><h2 tabindex="-1" autofocus>${esc(tile.name)}</h2>
 <p class="inspection-location">ช่อง ${node+1} · ${esc(DISTRICTS[tile.district])}${TOWN_LANDMARKS[node]?` · ${esc(TOWN_LANDMARKS[node])}`:""}</p>
 ${town?`<p class="inspection-owner">Lv.${town.level} · เจ้าของ ${esc(owner?.name??"ไม่ทราบ")}</p>`:invaded?'<p class="inspection-owner">บอสบุก · เมืองไร้เจ้าของ</p>':""}
 ${destinationFactsMarkup(game,player,node)}
 ${options.length?`<section class="inspection-services"><h3>บริการประจำเมือง</h3>${options.map(option=>`<div><strong>${esc(option.title)}</strong><b>${option.total} เหรียญ</b><p>${esc(option.detail)}${town?.owner===player.id?" · ส่วนลดเจ้าของเมือง 50%":` · รวมค่าผ่านทาง ${option.toll}`}${option.disabled?` · ${esc(option.disabled)}`:""}</p></div>`).join("")}</section>`:""}
 ${selectable?`<button class="primary wide" data-cmd="inspect-destination" data-node="${node}">เลือกเป็นปลายทาง ${icon("arrow")}</button>`:""}</div>`;
}

export function bagMarkup(game:Game,player:Player){
 const canUse=game.phase==="roll"&&game.players[game.turn].id===player.id&&!game.usedItem;
 const unavailable=(item:Item)=>!canUse || (item==="potion"?player.hp>=maxHp(player):item==="ward"?!!player.prankShield:
  item==="dice"?false:prankTargets(game,player,item).length===0);
 return `<div class="bag-panel"><h2 tabindex="-1" autofocus>${icon("bag")} กระเป๋า ${player.items.length}/4</h2><p>ใช้ได้หนึ่งชิ้นก่อนทอยในเทิร์นของคุณ</p>
 <div class="bag-items">${player.items.length?player.items.map(item=>`<article><div><h3>${esc(ITEMS[item].name)}</h3><p>${esc(ITEMS[item].description)}</p></div>
 <button class="secondary" data-cmd="item" data-item="${item}"${unavailable(item)?" disabled":""}>ใช้ไอเทม</button></article>`).join(""):'<p class="bag-empty">กระเป๋าว่าง · ซื้อไอเทมเพิ่มได้ที่ร้านพเนจร</p>'}</div></div>`;
}
