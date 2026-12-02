import {combatMaxHp} from "../../shared/path-combat.ts";
import {pathWorldMarkup} from "./path-world-ui.ts";
import { jobCombatSummary, jobSkillUnavailable, jobStatusSummary } from "../../shared/job-combat.ts";
import "./style.css";
import "./readability.css";
import "./boss-combat.css";
import {bossReadinessMarkup,skillEffectMarkup} from "./boss-combat-ui.ts";
import {destinationFactsMarkup,tileInspectionMarkup,bagMarkup} from "./readability.ts";
import { BoardScene } from "./scene.ts";
import { Network } from "./net.ts";
import { icon, escapeHtml as esc, formatTime, canAct, recoveryText } from "./ui.ts";
import {
  JOBS,
  JOB_IDS,
  ITEMS,
  COLORS,
  type Action,
  type Game,
  type Player,
  type Item,
  type Job,
  type SkillSlot,
  type Relic,
  type PathOption,
  type PathWorldCommand,
} from "../../shared/types.ts";
import { maxHp, wealth, rankings, xpToNextLevel } from "../../shared/rules.ts";
import { BOSS_TILE_ID, DISTRICTS, MAP, TOWN_LANDMARKS, routeTo,routeOptions } from "../../shared/map.ts";
import {regionalGuide,routeChoiceMarkup,regionMarkup} from "./map-guide.ts";
import {forecastDescription} from "../../shared/world-events.ts";
import { BOSS_MIN_LEVEL, pendingBattleFor, canChallengeBoss, cityEncounter, duelReward, pveOpponent, bossPhase } from "../../shared/encounters.ts";
import { JOB_TRAITS, playerJobPath } from "../../shared/job-traits.ts";
import { townToll } from "../../shared/gear.ts";
import {questPanel,enchantmentShop,routeDanger,prankTargetMarkup} from "./gameplay.ts";
import { jobPathChoices, playerBuildMarkup, relicShopMarkup, bossContributionMarkup, pathOptionsMarkup, selectedPathOption, pathTrainingSkill, pathTileDetailsMarkup } from "./progression.ts";
import { townServiceMarkup } from "./town-services.ts";
import { FULL_BAG_COINS, treasureTable } from "../../shared/treasure.ts";
import { treasureGradient, treasureSectors, treasureWheelAngle } from "./treasure-wheel.ts";
import { SKILL_TREE, canUpgradeSkill, describeSkill, skillPoints, skillRank } from "../../shared/skills.ts";
import { validJob, type LobbySeat, type RoomView } from "../../shared/protocol.ts";
import { setSound, tone } from "./audio.ts";
import { RollWheel, rollSpinDuration, sameTurn } from "./wheel.ts";
import { CombatStage, combatPortrait, foeIcon } from "./combat.ts";
const $ = (id: string) => document.getElementById(id)!;
const requestedRoom = new URLSearchParams(location.search).get("room")?.trim().toUpperCase() ?? "";
const invitedRoom = /^[A-Z0-9]{5}$/.test(requestedRoom) ? requestedRoom : undefined;
const wheel = new RollWheel($("roll-wheel"));
let room: RoomView | undefined,
  clockOffset = 0,
  sound = false,
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
  oldTurn = "",
  ended = false;
let board: BoardScene | undefined;
const pathSelections = new Map<string, PathOption>();
function pathSelectionKey(game: Game, player: Player) {
  return `${game.startedAt}-${player.id}-${player.job}-${player.jobPath}`;
}
function inspectionMarkup(game: Game, player: Player, node: number) {
  const markup = tileInspectionMarkup(game,player,node);
  return markup.slice(0,markup.lastIndexOf("</div>")) + pathTileDetailsMarkup(game,node) + "</div>";
}
let destinationPreview: number | undefined;
let destinationRoute=0;
let mapExpanded = false;
let inspectedNode: number | undefined;
let tileDialog: HTMLDialogElement | undefined;
let bossDialog: HTMLDialogElement | undefined;
let bagDialog: HTMLDialogElement | undefined;
let playersDialog: HTMLDialogElement | undefined;
let itemDialog: HTMLDialogElement | undefined;
let pendingItem: Item | undefined;
let mapDialog:HTMLDialogElement|undefined;
let skillsDialog: HTMLDialogElement | undefined;
let questDialog: HTMLDialogElement | undefined;
let selectedPlatformJob: Job | undefined;
let platformLaunchError: string | undefined;
let eventAlertTimer: ReturnType<typeof setTimeout> | undefined;
const combatStage = new CombatStage($("combat-stage"), (node) => board?.tileAnchor(node));
const button = (label: string, cmd: string, extra = "", disabled = false) =>
  `<button data-cmd="${cmd}" ${extra} ${disabled ? "disabled" : ""}>${label}</button>`;
const crown = `<span class="brandmark">${icon("crown")}</span>`;
const toast = (s: string) => {
  $("toast").textContent = s;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 4500);
};
function hideEventAlert() {
  clearTimeout(eventAlertTimer);
  $("event-alert").className = "";
  $("event-alert").textContent = "";
}
function showEventAlert(kind: "invasion" | "theft" | "capture" | "fate" | "event", title: string, detail: string) {
  const glyph = { invasion: "fang", theft: "coin", capture: "town", fate: "star", event: "star" }[kind];
  const alert = $("event-alert");
  alert.className = `show ${kind}`;
  alert.innerHTML = `<span class="event-alert-icon">${icon(glyph)}</span><div><strong>${esc(title)}</strong><p>${esc(detail)}</p></div>`;
  clearTimeout(eventAlertTimer);
  eventAlertTimer = setTimeout(hideEventAlert, kind === "invasion" ? 7400 : 5200);
}
function announceGameEvent(game: Game, previous?: Game) {
  const sabotage = game.lastSabotageEvent;
  if (sabotage && sabotage.serial !== previous?.lastSabotageEvent?.serial) {
    showEventAlert("event","กลแกล้งบนเกาะ",sabotage.message);
    return;
  }
  const own = game.players.find(p=>p.id===network.id);
  const prior = previous?.players.find(p=>p.id===network.id);
  if(own?.forecast && own.forecast.round!==prior?.forecast?.round){
    showEventAlert("event",`พยากรณ์รอบ ${own.forecast.round}`,forecastDescription(game,own.forecast));
    return;
  }
  if (own?.comebackClaimed && !prior?.comebackClaimed) {
    showEventAlert("event","สำเร็จสัญญาพลิกเกม","รับรางวัลแล้ว · ดูรายละเอียดในเมนูภารกิจ");
    return;
  }
  if (own?.secretQuest?.completed && !prior?.secretQuest?.completed) {
    showEventAlert("event","ภารกิจลับสำเร็จ!","รับรางวัลแล้ว · ดูรายละเอียดในเมนูภารกิจ");
    return;
  }
  const boss = pveOpponent(game, "boss", BOSS_TILE_ID);
  const oldBoss = previous && pveOpponent(previous, "boss", BOSS_TILE_ID);
  if (oldBoss && game.phase !== "finished" && bossPhase(boss.hp, boss.maxHp) !== bossPhase(oldBoss.hp, oldBoss.maxHp)) {
    showEventAlert("event", `ราชามังกร · ${bossPhase(boss.hp, boss.maxHp)}`, `เหลือ ${boss.hp}/${boss.maxHp} HP · ทุกคนเห็นโอกาสชิงมงกุฎแล้ว`);
    return;
  }
  const world = game.lastWorldEvent;
  if (world?.round === game.round && world.round !== previous?.lastWorldEvent?.round) {
    showEventAlert(world.type, world.type === "invasion" ? "บอสบุกเมือง" : "โจรออกปล้น", world.message);
    return;
  }
  if (previous) {
    for (const [id, town] of Object.entries(game.towns)) {
      if (town.owner === previous.towns[Number(id)]?.owner) continue;
      const owner = game.players.find((p) => p.id === town.owner);
      if (!owner) continue;
      showEventAlert("capture", "ยึดเมืองสำเร็จ", `${MAP[Number(id)].name} · เจ้าของ ${owner.name}`);
      return;
    }
  }
  const landing = game.lastLandingEvent;
  if (landing && (!previous || !sameTurn(previous, game) ||
    landing.name !== previous.lastLandingEvent?.name || landing.detail !== previous.lastLandingEvent?.detail ||
    landing.node !== previous.lastLandingEvent?.node)) {
    showEventAlert(landing.kind === "fate" ? "fate" : "event",
      landing.kind === "fate" ? `โชคชะตา · ${landing.name}` : landing.name,
      `${game.players[game.turn].name} · ${landing.detail}`);
  }
}
function bridge(type: "ready" | "ended" | "leave") {
  if (parent === window) return;
  let origin = "*";
  try {
    if (document.referrer) origin = new URL(document.referrer).origin;
  } catch {}
  parent.postMessage({ source: "nakalite-game", type }, origin);
}
try {
  board = new BoardScene($("world"), previewMove, inspectTile);
  board.reduce(reduced);
} catch {
  $("world").innerHTML =
    '<div class="graphics-error">เปิดฉาก 3D ไม่ได้ · ลองเปิด hardware acceleration หรือใช้เบราว์เซอร์รุ่นใหม่<br>ยังเลือกเดินผ่านปุ่มชื่อช่องด้านล่างได้</div>';
}
function renderTools() {
  const tools = $("tools");
  const stateKey = [!!room?.game, mapExpanded, sound, reduced].join(":");
  if (tools.dataset.state === stateKey) return;
  const menuOpen = tools.querySelector<HTMLDetailsElement>(".tool-menu")?.open;
  const hadFocus = tools.contains(document.activeElement);
  tools.dataset.state = stateKey;
  if (room?.game) {
    $("tools").innerHTML =
      button(mapExpanded ? "กลับไปเล่น" : "ขยายแผนที่", "map-size", `class="tool map-size" aria-pressed="${mapExpanded}"`) +
      button(icon("map"), "map-guide", 'class="tool" aria-label="คู่มือแผนที่" title="คู่มือแผนที่"') +
      `<details class="tool-menu"${menuOpen ? ' open=""' : ""}><summary aria-label="เมนูเกม"><span aria-hidden="true">☰</span><span>เมนู</span></summary><div class="tool-menu-items">
        ${button(`${icon("sound")} เสียง · ${sound ? "เปิด" : "ปิด"}`, "sound")}
        ${button("◈ คืนมุมกล้อง", "camera")}
        ${button(`${reduced ? "▶" : "Ⅱ"} เอฟเฟกต์ · ${reduced ? "ลดการเคลื่อนไหว" : "เต็มรูปแบบ"}`, "motion")}
        ${button("ผู้เล่นทั้งหมด", "players")}
        ${button("วิธีเล่น", "help")}
      </div></details>`;
    if (hadFocus) tools.querySelector<HTMLElement>(".tool-menu > summary")?.focus({preventScroll:true});
    return;
  }
  $("tools").innerHTML =
    button(
      icon("sound"),
      "sound",
      `aria-label="เปิดหรือปิดเสียง" title="เสียง" class="tool ${sound ? "on" : ""}"`,
    ) +
    button(
      "◈",
      "camera",
      'class="tool" aria-label="คืนมุมกล้อง" title="คืนมุมกล้อง"',
    ) +
    button(
      reduced ? "▶" : "Ⅱ",
      "motion",
      `class="tool" aria-label="ลดการเคลื่อนไหว" title="ลดการเคลื่อนไหว"`,
    ) +
    (room?.game ? button("ผู้เล่น", "players", 'class="tool landscape-players" aria-label="ดูผู้เล่น"')+
    button(mapExpanded ? "กลับไปเล่น" : "ขยายแผนที่", "map-size", `class="tool map-size" aria-pressed="${mapExpanded}"`) : "") +
    button(icon("map"),"map-guide",'class="tool" aria-label="คู่มือแผนที่" title="คู่มือแผนที่"')+
    button("?", "help", 'class="tool" aria-label="วิธีเล่น"');
}
const network = new Network(
  (r, now) => {
    const previous = room?.game;
    const game = r.game;
    clockOffset = now - Date.now();
    if (room?.code !== r.code) {
      selectedPlatformJob = undefined;
      hideEventAlert();
    }
    platformLaunchError = undefined;
    room = r;
    if (!game || game.phase === "finished" || previous?.startedAt !== game.startedAt ||
        (game.phase === "combat" && canAct(game,network.id) &&
          (previous?.phase !== "combat" || !canAct(previous,network.id))) ||
        (previous && !sameTurn(previous,game) && game.players[game.turn].id === network.id)) {
      mapExpanded = false;
      closeGameDialogs();
    }
    if (game?.phase !== "move" || !previous || !sameTurn(previous, game))
      destinationPreview = undefined;
    if (game?.phase === "move") {
      const duration = rollSpinDuration(previous, game, now, reduced);
      if (duration !== undefined) {
        wheel.show(game.dice, duration, () => {
          if (duration === 0) return;
          board?.update(room?.game);
          render();
        });
      } else if (!previous || !sameTurn(previous, game)) wheel.clear();
    } else wheel.clear();
    board?.update(game, !wheel.spinning, network.id);
    const exchange = game?.lastExchange;
    const newExchange = !!(previous && game && exchange &&
      previous.startedAt === game.startedAt &&
      exchange.revision > previous.revision);
    if (!game || game.phase === "finished" || game.phase === "move" ||
        previous?.startedAt !== game.startedAt) combatStage.clear();
    else if (newExchange && exchange) {
      board?.playClash(exchange);
      combatStage.show(exchange, reduced);
    }
    if (r.game) {
      const turn = `${r.game.round}-${r.game.turn}`;
      if (oldTurn && oldTurn !== turn) tone("turn");
      oldTurn = turn;
      if (r.game.phase === "finished" && !ended) {
        ended = true;
        tone("win");
        bridge("ended");
      }
    } else ended = false;
    render(newExchange);
    if (game && game.phase !== "finished")
      announceGameEvent(game, previous?.startedAt === game.startedAt ? previous : undefined);
    if (skillsDialog?.open && game && game.phase !== "finished") {
      const cards = skillsDialog.querySelector(".skill-cards")!;
      const markup = skillCards(game);
      if (cards.innerHTML !== markup) cards.innerHTML = markup;
    } else if (skillsDialog?.open) skillsDialog.close();
    const own = game?.players.find(p=>p.id===network.id);
    if (game && own && game.phase !== "finished") {
      if (tileDialog?.open && inspectedNode !== undefined) tileDialog.querySelector(".tile-inspection")!.outerHTML = inspectionMarkup(game,own,inspectedNode);
      if (bossDialog?.open) bossDialog.querySelector(".boss-readiness")!.outerHTML = bossReadinessMarkup(game,own);
      if (bagDialog?.open) bagDialog.querySelector(".bag-panel")!.outerHTML = bagMarkup(game,own);
      if (playersDialog?.open) playersDialog.querySelector(".players-panel")!.innerHTML = playerCardsMarkup(game);
      if (itemDialog?.open && pendingItem) {
        if (game.phase !== "roll" || game.players[game.turn].id !== own.id || game.usedItem || !own.items.includes(pendingItem)) itemDialog.close();
        else if (pendingItem !== "dice") itemDialog.querySelector(".item-target-panel")!.innerHTML = prankTargetMarkup(game,own,pendingItem);
      }
    }
    if(mapDialog?.open && game && own){
      mapDialog.querySelector(".regional-guide")!.outerHTML=regionalGuide(game,own);
    }else if(mapDialog?.open)mapDialog.close();
    if (questDialog?.open && game && own && game.phase !== "finished") {
      const panel = questDialog.querySelector(".quest-panel")!;
      panel.outerHTML = questPanel(game,own,game.turn === game.players.indexOf(own) && game.phase === "roll");
    } else if (questDialog?.open) questDialog.close();
  },
  (s) => {
    $("connection").textContent = s;
    $("connection").style.display = s ? "block" : "none";
  },
  (message) => {
    toast(message);
    if (network.platformEntry && (!room || message.includes("90 วินาที"))) {
      platformLaunchError = message;
      if (!room) render();
    }
  },
  () => {
    room = undefined;
    hideEventAlert();
    selectedPlatformJob = undefined;
    mapExpanded = false;
    closeGameDialogs();
    destinationPreview = undefined;
    wheel.clear();
    combatStage.clear();
    skillsDialog?.close();
    questDialog?.close();
    mapDialog?.close();
    board?.update();
    render();
  },
);
function sendAction(action: Action) {
  if (action.type === "move" &&
      (wheel.spinning || room?.game?.players[room.game.turn].id !== network.id))
    return;
  tone(action.type === "roll" ? "roll" : "click");
  network.send({ type: "action", action });
}
function previewMove(node: number) {
  const game = room?.game;
  if (wheel.spinning || game?.phase !== "move" ||
      game.players[game.turn]?.id !== network.id || !game.destinations.includes(node)) return;
  if (destinationPreview === node) {
    sendAction({ type: "move", node,path:routeOptions(game.players[game.turn].pos,node,game.dice)[destinationRoute] });
    return;
  }
  destinationPreview = node;
  destinationRoute=0;
  board?.previewDestination(node);
  render();
  $("confirm-destination")?.focus();
}
function portrait(index: number, job: Job) {
  return `<span class="portrait" style="--hero:${COLORS[index % 6]}">${combatPortrait(job, "sword")}</span>`;
}
function playerExperience(player: Player) {
  const goal = xpToNextLevel(player.level);
  const track = goal === undefined
    ? '<div class="exp-track" aria-hidden="true"><i style="width:100%"></i></div>'
    : `<div class="exp-track" role="progressbar" aria-label="ประสบการณ์ถึงเลเวลถัดไป" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${player.xp}"><i style="width:${100 * player.xp / goal}%"></i></div>`;
  return `<div class="player-exp">${track}<small>EXP ${goal === undefined ? "MAX" : `${player.xp}/${goal}`}</small></div>`;
}
function playerCardsMarkup(g: Game) {
  return g.players.map((p, i) => `
    <article class="player-card ${i === g.turn ? "active" : ""} ${p.id === network.id ? "you" : ""}" style="--hero:${COLORS[i]}">
      ${portrait(i, p.job)}
      <div class="player-info">
        <strong>${esc(p.name)} ${p.id === network.id ? "<em>คุณ</em>" : ""}</strong>
        <small>${JOBS[p.job].name} · LV.${p.level} ${room?.seats[i]?.online ? "" : "· หลุด"}</small>
        ${p.recoveryTurns === undefined ? "" : `<small class="recovery-status">${recoveryText(p.recoveryTurns)}</small>`}
        <small class="player-hp">HP ${p.hp}/${maxHp(p)}</small><div class="health"><i style="width:${(p.hp / maxHp(p)) * 100}%"></i></div>
        ${playerJobPath(p) ? `<small class="player-path">${esc(playerJobPath(p)!.name)}</small>` : ""}
        ${playerExperience(p)}
        ${p.prankShield ? `<small class="prank-shield-status">${icon("shield")} โล่กันแกล้ง · 1 ครั้ง</small>` : ""}
        ${p.townWard ? `<small class="town-ward-status">${icon("shield")} พรคุ้มภัย · PvE −20%</small>` : ""}
      </div>
      <dl class="player-balances">
        <div class="cash-balance"><dt>${icon("coin")} เงินสด</dt><dd>${p.coins.toLocaleString()}</dd></div>
        <div class="wealth-balance"><dt>ทรัพย์สินรวม</dt><dd>${wealth(g, p).toLocaleString()}</dd></div>
      </dl>
    </article>`).join("");
}
function render(newExchange = false) {
  const gameView = room?.game;
  const viewKey = gameView ? `${gameView.startedAt}:${gameView.round}:${gameView.turn}:${gameView.phase}` : "";
  const keepPosition = $("actions").dataset.viewKey === viewKey;
  const actionScroll = keepPosition ? $("actions").querySelector(".action-content")?.scrollTop ?? 0 : 0;
  const focused = (document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLSelectElement) && $("actions").contains(document.activeElement)
    ? document.activeElement : undefined;
  const focusSelector = keepPosition && focused ? focused instanceof HTMLSelectElement
    ? "#path-combat-option"
    : Object.entries(focused.dataset).map(([name,value])=>`[data-${name}="${CSS.escape(value!)}"]`).join("") : "";
  $("actions").dataset.viewKey = viewKey;
  document.body.classList.toggle("home-screen", !room && !network.platformEntry);
  document.body.classList.toggle("playing", !!room?.game);
  document.body.classList.toggle("map-expanded", mapExpanded && !!room?.game);
  board?.inspectMode(mapExpanded);
  renderTools();
  document.body.classList.toggle("lobby", !!room && !room.game);
  $("header").innerHTML =
    `<a class="brand" href="./">${crown}<span>CROWNFALL<small>ศึกชิงเมือง</small></span></a><div class="header-right">${room?.game ? `<span class="pill">${icon("clock")} <b id="match-clock"></b></span><span class="pill">รอบ <b>${room.game.round}</b></span>` : `<span class="edition">A LITTLE KINGDOM. A GRAND ADVENTURE.</span>`}<span class="live-dot"></span><span class="online-label">${room ? "ห้อง " + esc(room.code) : "MULTIPLAYER ADVENTURE"}</span></div>`;
  $("roster").innerHTML = "";
  $("actions").innerHTML = "";
  $("feed").innerHTML = "";
  if (!room) {
    if (network.platformEntry) renderPlatformEntry();
    else renderHome();
    return;
  }
  if (!room.game) {
    if (room.platform) renderPlatformPreparation(room);
    else renderLobby();
    return;
  }
  $("overlay").innerHTML = "";
  const g = room.game;
  const me = g.players.find((p) => p.id === network.id)!;
  const current = g.players[g.turn];
  $("roster").innerHTML =
    `<div class="eyebrow">THE CONTENDERS <span>${g.players.length} นักผจญภัย</span></div>${button(`ผู้เล่น ${g.players.length} คน`,"players",'class="players-toggle"')}${playerCardsMarkup(g)}<div class="legend"><span><i class="town-dot"></i> เมือง</span><span><i class="shop-dot"></i> ร้านค้า</span><span><i class="heal-dot"></i> ฟื้นพลัง</span></div>`;
  const events = wheel.spinning ? g.log.slice(0, -1) : g.log;
  $("feed").innerHTML = `<div class="eyebrow">บันทึกการผจญภัย</div>${events
    .slice(-4)
    .reverse()
    .map((t, i) => `<p class="${i === 0 ? "latest" : ""}">${esc(t)}</p>`)
    .join("")}`;
  if (g.phase === "finished") {
    renderResults(g);
    return;
  }
  const active = canAct(g, network.id);
  const myTurn = current.id === network.id;
  const heading = wheel.spinning ? "กำลังหมุนวงล้อ…" : active
    ? g.phase === "combat"
      ? "เลือกการต่อสู้"
      : g.phase === "move"
        ? "เลือกเส้นทางของคุณ"
        : "ตาของคุณแล้ว"
    : `ตาของ ${esc(current.name)}`;
  const actionContent = wheel.spinning
    ? ""
    : g.battle
      ? renderBattle(g, active ? me : current, active, newExchange)
      : g.treasureSpin || g.treasureResult
        ? renderTreasure(g, active)
      : active
        ? controls(g, me) + (["roll","encounter","shop","town"].includes(g.phase) ? pathWorldMarkup(g,me) : "")
        : `<div class="waiting"><span class="waiting-dice">${icon("dice")}</span><div><h3>${me.recoveryTurns === undefined ? "การผจญภัยกำลังดำเนินต่อ" : `พักที่ปราสาท · ${recoveryText(me.recoveryTurns)}`}</h3><p>${esc(g.lastExchange?.result ?? g.lastEvent)}</p></div></div>`;
  const points = skillPoints(me);
  const event = g.lastLandingEvent;
  const eventNotice = event && (g.phase !== "end" || g.lastExchange?.result) ? `<div class="landing-event">${icon("star")}<strong>${esc(event.name)}</strong><span>${esc(event.detail)}</span></div>` : "";
  const worldEvent = g.lastWorldEvent?.round === g.round ? g.lastWorldEvent : undefined;
  const worldNotice = worldEvent ? `<div class="world-notice ${worldEvent.type}">${icon(worldEvent.type === "invasion" ? "fang" : "coin")}<div><strong>${worldEvent.type === "invasion" ? "บอสบุกเมือง" : "โจรออกปล้น"}</strong><p>${esc(worldEvent.message)}</p></div></div>` : "";
  const cityBossNotice = g.cityBoss
    ? `<span class="city-boss-chip" title="${esc(MAP[g.cityBoss.node].name)}">${icon("fang")} เมือง #${g.cityBoss.node + 1} ถูกบุก</span>`
    : "";
  const boss = pveOpponent(g, "boss", BOSS_TILE_ID);
  const bossNotice = `<span class="boss-chip" title="ลานราชามังกร · เลเวล ${BOSS_MIN_LEVEL}+ · ชนะแล้วจบเกม">${icon("crown")} บอส #${BOSS_TILE_ID + 1} · ${boss.hp} HP · ${bossPhase(boss.hp, boss.maxHp)}</span>`;
  $("actions").innerHTML =
    `<div class="turn-strip"><span class="turn-badge">${icon(myTurn ? "dice" : "clock")}</span><div><small>ROUND ${String(g.round).padStart(2, "0")}</small><strong>${heading}</strong></div>${cityBossNotice}${bossNotice}<span class="turn-timer" id="turn-clock"></span></div><div class="action-content">${actionContent}${worldNotice}${eventNotice}</div><div class="inventory-bar"><span>${icon("heart")} ${me.hp}/${maxHp(me)}</span><span>${icon("coin")} ${me.coins}</span><span>${icon("sword")} ${me.weapon}</span><span>${icon("shield")} ${me.armor}</span>${button(`${icon("star")} สกิล${points ? ` · ${points} แต้ม` : ""}`, "skills", `class="item-chip skill-chip${points ? " can-spend" : ""}"`)}${button(`${icon("star")} ภารกิจ`,"quests",'class="item-chip quest-chip"')}${button(`${icon("bag")} กระเป๋า ${me.items.length}/4`,"bag",'class="item-chip"')}${button(`${icon("crown")} บอสท้ายเกม`,"boss-readiness",'class="item-chip boss-readiness-button"')}${g.phase === "shop" ? button("ออกจากร้าน", "end", 'class="primary shop-exit"') : ""}</div>`;
  $("actions").querySelector(".action-content")!.scrollTop = actionScroll;
  if (focusSelector && !document.querySelector("dialog[open]"))
    $("actions").querySelector<HTMLElement>(focusSelector)?.focus({preventScroll:true});
  updateClock();
  syncTreasureWheel(g);
}
function homeJobDetails(job: Job) {
  const { name, description, hp, attack, defense } = JOBS[job];
  return `<div class="job-preview-summary">
      ${combatPortrait(job, "sword")}
      <div><h2>${name}</h2><p>${description}</p><p class="job-trait-preview">${esc(JOB_TRAITS[job].name)} · ${esc(JOB_TRAITS[job].description)}</p></div>
    </div>
    <dl class="job-preview-stats">
      <div><dt>${icon("heart")} พลังชีวิต</dt><dd>${hp}</dd></div>
      <div><dt>${icon("sword")} โจมตี</dt><dd>${attack}</dd></div>
      <div><dt>${icon("shield")} ป้องกัน</dt><dd>${defense}</dd></div>
    </dl>
    <ul class="job-preview-skills" aria-label="สกิลประจำอาชีพ">
      ${SKILL_TREE[job].map((skill) =>
        `<li><small>เลเวล ${skill.unlock}</small><strong>${skill.name}</strong></li>`,
      ).join("")}
    </ul>`;
}
function renderHome() {
  const defaultJob = JOB_IDS[0];
  const choices = JOB_IDS.map((job) => `<label class="job-choice">
    <input type="radio" name="job" value="${job}" ${job === defaultJob ? "checked" : ""}>
    ${combatPortrait(job, "sword")}<span>${JOBS[job].name}</span>
  </label>`).join("");
  $("overlay").innerHTML = `<section class="home">
    <div class="home-intro">
      <div class="eyebrow"><span class="tiny-line"></span> WELCOME TO AURORA ISLE</div>
      <h1>หนึ่งเกาะ<br>หกผู้กล้า<br><span>มงกุฎเดียว.</span></h1>
      <p class="home-desc">ออกผจญภัย ยึดเมือง สะสมพลัง<br>แล้วชิงจังหวะโค่นราชามังกร</p>
      <div class="home-meta"><span>${icon("users")} 2–6 คน</span><span>${icon("clock")} ไม่เกิน 55 นาที</span><span>${icon("dice")} ผลัดกันเดิน</span></div>
    </div>
    <div class="start-panel">
      <div class="start-identity">
        <label for="name">ชื่อของนักผจญภัย</label>
        <input id="name" maxlength="20" placeholder="ชื่อของคุณ" autocomplete="nickname" value="${esc(localStorage.getItem("crownfall-name") ?? "นักผจญภัย")}">
      </div>
      <fieldset class="job-picker"><legend>เลือกอาชีพ</legend>${choices}</fieldset>
      <div id="home-job-details" class="job-preview" aria-live="polite" aria-atomic="true">${homeJobDetails(defaultJob)}</div>
      <div class="start-actions">
        ${invitedRoom ? button(`เข้าร่วมห้อง ${invitedRoom} ${icon("arrow")}`, "join", 'class="primary wide"')
          : button(`${icon("crown")} สร้างการผจญภัย ${icon("arrow")}`, "create", 'class="primary wide"')}
        ${invitedRoom ? '<a href="./">กลับหน้าสร้างเกม</a>' : ""}
      </div>
    </div>
  </section>`;
}
function renderPlatformEntry() {
  $("overlay").innerHTML = `<section class="lobby-panel platform-entry"><h1>${platformLaunchError ? "เข้าเกมไม่ได้" : "กำลังยืนยันบัญชี"}</h1><p role="status">${esc(platformLaunchError ?? "กำลังเชื่อมต่อกับ NAKALITE…")}</p>${parent === window ? "" : button("กลับ NAKALITE", "back-to-platform", 'class="secondary"')}</section>`;
}
function profileAvatar(seat: LobbySeat) {
  return `<span class="platform-avatar" aria-hidden="true">${icon("users")}${seat.avatar ? `<img src="${esc(seat.avatar)}" alt="" referrerpolicy="no-referrer">` : ""}</span>`;
}
function renderPlatformPreparation(r: RoomView) {
  const me = r.seats.find((seat) => seat.id === network.id);
  if (!me) return;
  const selected = me.job ?? selectedPlatformJob;
  const ready = r.seats.filter((seat) => seat.ready && seat.online).length;
  const scrollTop = document.querySelector(".platform-jobs")?.scrollTop;
  const cards = JOB_IDS.map((job) => {
    const info = JOBS[job];
    return button(`${combatPortrait(job, "sword")}<strong>${info.name}</strong><small>${info.description}</small><span class="platform-job-stats">HP ${info.hp} · ATK ${info.attack} · DEF ${info.defense}</span>`,
      "platform-select-job", `class="platform-job" data-job="${job}" aria-pressed="${job === selected}"`, me.ready);
  }).join("");
  const players = r.seats.map((seat) => {
    const status = seat.online ? (seat.job ? `${JOBS[seat.job].name} · พร้อม` : "กำลังเลือกอาชีพ")
      : (seat.ready ? "รอเชื่อมต่อใหม่" : "รอเข้าเกม");
    return `<li class="platform-seat">${profileAvatar(seat)}<div><strong>${esc(seat.name)}${seat.id === me.id ? " <small>คุณ</small>" : ""}</strong><span>${status}</span></div></li>`;
  }).join("");
  $("overlay").innerHTML = `<section class="lobby-panel platform-prep">
    <div class="platform-profile">${profileAvatar(me)}<div><small>บัญชี NAKALITE</small><strong>${esc(me.name)}</strong></div>${r.waitingUntil ? `<span class="pill platform-clock" aria-label="เวลาที่เหลือ">${icon("clock")} <b id="platform-prepare-clock"></b></span>` : ""}</div>
    <div class="platform-job-heading"><h1>เลือกอาชีพของคุณ</h1><span>${JOB_IDS.length} อาชีพ</span></div>
    <div class="platform-jobs" role="group" aria-label="อาชีพ">${cards}</div>
    <div class="platform-confirm">${me.ready ? `<p role="status">ยืนยันอาชีพแล้ว · รอผู้เล่นคนอื่น</p>` : button(`ยืนยันอาชีพ ${icon("arrow")}`, "platform-confirm-job", 'class="primary"', !selected)}</div>
    <div class="platform-roster-title"><h2>ผู้เล่นในแมตช์</h2><span>${ready}/${r.seats.length} พร้อม</span></div>
    <ul class="platform-roster">${players}</ul>
  </section>`;
  const choices = document.querySelector(".platform-jobs")!;
  if (scrollTop !== undefined) choices.scrollTop = scrollTop;
  else if (selected) {
    const selectedCard = choices.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    choices.scrollTop = selectedCard.getBoundingClientRect().top - choices.getBoundingClientRect().top;
  }
  updateClock();
}
function renderLobby() {
  const r = room!;
  const host = r.host === network.id;
  const me = r.seats.find((s) => s.id === network.id)!;
  $("overlay").innerHTML =
    `<section class="lobby-panel"><div class="eyebrow">THE ADVENTURE STARTS HERE</div><h1>รวมพลผู้กล้า<span>.</span></h1><p>เลือกอาชีพ ชวนเพื่อน แล้วออกชิงเมืองด้วยกัน</p><div class="room-code"><small>รหัสห้อง</small><strong>${esc(r.code)}</strong>${button("คัดลอกลิงก์", "copy", 'class="text-button"')}</div><div class="lobby-seats">${Array.from(
      { length: 6 },
      (_, i) => {
        const p = r.seats[i];
        return p
          ? `<div class="lobby-seat">${p.job ? portrait(i, p.job) : ""}<div><strong>${esc(p.name)} ${p.id === r.host ? "♛" : ""}</strong><small>${p.job ? JOBS[p.job].name : "เลือกอาชีพ"} ${p.bot ? "· บอท" : ""}</small></div><span class="ready-label ${p.ready ? "ready" : ""}">${p.ready ? "พร้อมแล้ว" : "รอพร้อม"}</span></div>`
          : `<div class="lobby-seat empty"><span>＋</span> ที่ว่างสำหรับเพื่อน</div>`;
      },
    ).join(
      "",
    )}</div><div class="job-select"><label for="lobby-job">อาชีพของคุณ</label><select id="lobby-job" ${r.platform ? "disabled" : ""}>${Object.entries(
      JOBS,
    )
      .map(
        ([k, j]) =>
          `<option value="${k}" ${me.job === k ? "selected" : ""}>${j.name} — ${j.description}</option>`,
      )
      .join(
        "",
      )}</select></div><div class="lobby-buttons">${r.platform ? "<p>กำลังรอผู้เล่นจาก NAKALITE · เริ่มอัตโนมัติเมื่อครบ</p>" : host ? `${button("＋ เพิ่มบอท", "add-bot", 'class="secondary"', r.seats.length >= 6)}${button("− บอท", "remove-bot", 'class="text-button"', !r.seats.some((p) => p.bot))}${button(`เริ่มการผจญภัย ${icon("arrow")}`, "start", 'class="primary"', r.seats.length < 2 || !r.seats.every((p) => p.ready))}` : button(me.ready ? "ยกเลิกพร้อม" : "พร้อมแล้ว", "ready", 'class="primary"')}</div>${button("ออกจากห้อง", "leave", 'class="text-button leave"')}<div class="lobby-note">เมือง 8 แห่ง · อาชีพ ${JOB_IDS.length} สาย · สะสมตราผู้ท้าชิงแล้วโค่นราชามังกรเพื่อชนะ</div></section>`;
}
function renderBattle(g: Game, player: Player, active: boolean, newExchange: boolean) {
  const battle = g.battle!;
  const defending = battle.target === player.id;
  const rival = defending ? g.players[g.turn] : g.players.find((p) => p.id === battle.target);
  const attacker = g.players[g.turn];
  const exchange = newExchange ? g.lastExchange : undefined;
  const left = defending ? exchange?.defender : exchange?.attacker;
  const right = defending ? exchange?.attacker : exchange?.defender;
  const chose = !!battle.choices[player.id];
  const selected = selectedPathOption(player,battle.choices[player.id]?.option ?? pathSelections.get(pathSelectionKey(g,player)));
  const locked = (id: string) => room?.duelLocked?.includes(id);
  const fighter = (name: string, hp: number, max: number, face: string, before?: number, id?: string) => {
    const progress = (value: number) => Math.max(0, Math.min(100, value / max * 100));
    const readiness = battle.kind === "pvp" && id
      ? `<span class="duel-ready${locked(id) ? " locked" : ""}">${locked(id) ? "ล็อกแล้ว" : "กำลังเลือก"}</span>`
      : "";
    const effect = id === left?.id ? left : id === right?.id ? right : undefined;
    return `<div class="fighter ${reduced ? "reduced-effects" : ""}">${skillEffectMarkup(effect)}${effect?.choice === "skill" ? `<span class="skill-cast-label">${esc(effect.skillName ?? "")}</span>` : ""}<div class="fighter-id">${face}<div><strong>${esc(name)}</strong>${readiness}</div></div><div class="health fighter-health"><i ${before === undefined || reduced ? "" : 'class="hp-shift"'} style="width:${progress(hp)}%;--from-hp:${progress(before ?? hp)}%"></i></div><small>HP ${hp} / ${max}</small></div>`;
  };
  const skills = SKILL_TREE[player.job].map((skill, index) => {
    const slot = index as SkillSlot;
    const rank = skillRank(player, slot);
    const locked = player.level < skill.unlock;
    const unavailable=jobSkillUnavailable(player,battle,slot);
    const info = pathTrainingSkill(player,slot);
    const description = info.description ?? describeSkill(skill.ranks[rank-1]);
    const detail = locked ? `ปลดที่เลเวล ${skill.unlock}` : unavailable ?? `แรงก์ ${rank} · ${description}`;
    return button(
      `${icon("star")}<span>${esc(info.name)}<small>${esc(detail)}</small></span>`,
      "fight",
      `data-choice="skill" data-skill="${slot}" class="secondary battle-skill"
       title="${esc(description)}"`,
      chose || locked || !!unavailable,
    );
  });
  const actions = !active ? "" : `${pathOptionsMarkup(player,selected,chose)}<div class="battle-buttons">${button(`${icon("sword")} โจมตี`, "fight", 'data-choice="attack" class="primary"', chose)}${button(`${icon("shield")} ป้องกัน`, "fight", 'data-choice="guard" class="secondary"', chose)}${button(`${icon("sword")} ทลายการ์ด`, "fight", 'data-choice="break" class="secondary break-button" title="ชนะการตั้งรับ แต่เสี่ยงต่อการโจมตีปกติ"', chose)}${skills.join("")}</div>`;
  const status = !active ? `กำลังดู ${esc(attacker.name)} ต่อสู้`
    : battle.kind === "pvp" ? (chose ? "ล็อกคำสั่งแล้ว · รอคู่ต่อสู้" : "เลือกคำสั่งของคุณ · เปิดพร้อมกันเมื่อเลือกครบ")
      : "";
  const warning = battle.intent ? `<p class="monster-warning">${icon("fang")}<strong>${esc(battle.intent.label)}</strong>${battle.intent.stance === "guard" ? " · ศัตรูตั้งรับ" : battle.intent.stance === "break" ? " · เตรียมทลายการ์ด · โจมตีเพื่อจับจังหวะ" : ` · สวนกลับแรงขึ้น +${battle.intent.bonus}`}</p>` : "";
  const retreat = active && battle.kind !== "pvp" && (battle.segmentExchanges ?? battle.exchange) > 0
    ? `<div class="battle-retreat">${button("พักการต่อสู้", "retreat", 'class="text-button"')}<small>เทิร์นถัดไปกลับมาสู้ต่อทันที</small></div>`
    : "";
  return `<div class="battle-board"><div class="battle-meta"><span>${battle.kind === "pvp" ? "ดวลผู้เล่น" : esc(MAP[attacker.pos].name)} · ยก ${(battle.segmentExchanges ?? battle.exchange) + 1}/3</span>${battle.kind === "pvp" ? '<span class="untimed-duel">รอทั้งสองฝ่ายเลือก</span>' : '<span id="battle-clock" aria-label="เวลาเลือกที่เหลือ"></span>'}</div><div class="battle-duel">${fighter(player.name, player.hp, combatMaxHp(player,battle), combatPortrait(player.job, "sword"), left?.hpBefore, player.id)}<span class="versus">VS</span>${fighter(rival?.name ?? battle.name, rival?.hp ?? battle.hp, rival ? combatMaxHp(rival,battle) : battle.maxHp, combatPortrait(rival?.job ?? battle.art, foeIcon(battle.kind)), right?.hpBefore, rival?.id)}</div>${warning}<div class="job-combat-state" aria-live="polite"><strong>${esc(JOBS[player.job].name)}</strong><p>${esc(jobCombatSummary(player,battle))}</p>${rival ? `<strong>${esc(rival.name)}</strong><p>${esc(jobCombatSummary(rival,battle))}</p>` : battle.enemyJobState && jobStatusSummary(battle.enemyJobState) ? `<strong>${esc(battle.name)}</strong><p>${esc(jobStatusSummary(battle.enemyJobState))}</p>` : ""}</div>${battle.townWard ? `<p class="battle-town-ward">${icon("shield")} พรคุ้มภัยทำงาน · ลดดาเมจที่รับ 20% ตลอดการต่อสู้นี้</p>` : ""}</div>${actions}${g.lastExchange?.result ? `<p class="battle-feedback" role="status">${esc(g.lastExchange.result)}</p>` : ""}${active ? `<p class="battle-tactics">${battle.prepared?.[player.id] ? "เตรียมโจมตีแล้ว · " : ""}${esc(JOB_TRAITS[player.job].name)} · โจมตีจับจังหวะทลายการ์ด / ทลายการ์ดเจาะการตั้งรับ</p>` : ""}${retreat}${status ? `<p class="hint">${status}</p>` : ""}`;
}
function renderTreasure(g: Game, active: boolean) {
  const table=treasureTable(g.players[g.turn].pos);
  const spin = g.treasureSpin;
  const result = g.treasureResult;
  const chosen = result?.index;
  const labels = treasureSectors.map(({ center, glyph }, index) =>
    `<span class="loot-sector${chosen === index ? " loot-winner" : ""}" style="--sector:${center}deg">
       <span>${icon(glyph)}<b>${table[index].chance}%</b></span></span>`,
  ).join("");
  const legend = table.map(({ name, chance, grade, contents }, i) => {
    const detail = [
      contents.coins && `+${contents.coins} เหรียญ`,
      contents.item && ITEMS[contents.item].name,
      contents.damage && `เสียสูงสุด ${contents.damage} HP`,
      contents.slow && `เทิร์นถัดไปเดินน้อยลง ${contents.slow} ก้าว`,
    ].filter(Boolean).join(" · ");
    return `<li class="${grade}${chosen === i ? " loot-picked" : ""}" style="--loot-color:${treasureSectors[i].color}">
      <span class="loot-swatch"></span><span><strong>${name}</strong><small>${detail}</small></span><b>${chance}%</b></li>`;
  }).join("");
  const open = `${button("ผ่าน", "end", 'class="text-button"')}${button(`${icon("bag")} เปิดหีบ`, "openTreasure", 'class="primary"')}`;
  const controls = spin ? '<span class="loot-paused">Ⅱ หยุดเวลา</span>'
    : !active ? "" : result ? button("จบเทิร์น", "end", 'class="secondary"') : open;
  const notice = result
    ? `<p class="loot-result ${table[result.index].grade}"><strong>${table[result.index].name}</strong> · ${esc(result.detail)}</p>`
    : spin ? '<p class="loot-note">วงล้อกำลังหมุน…</p>'
    : `<p class="loot-note">กระเป๋าเต็มจะได้ ${FULL_BAG_COINS} เหรียญแทนไอเทม</p>`;
  const angle = chosen === undefined ? 0 : treasureWheelAngle(chosen, 1);
  return `<div class="loot-panel"><div class="loot-head"><h2>วงล้อสมบัติ</h2><div>${controls}</div></div>${notice}
    <div class="loot-layout"><div class="loot-wheel" aria-hidden="true">
      <div id="treasure-rotor" class="loot-rotor" style="--loot-angle:${angle}deg;background-image:${treasureGradient}">${labels}</div>
      <span class="loot-hub">${icon("bag")}</span><span class="loot-needle"></span>
    </div><ul class="loot-legend" aria-label="ผลและโอกาสของวงล้อสมบัติ">${legend}</ul></div></div>`;
}
function syncTreasureWheel(g: Game) {
  const spin = g.treasureSpin;
  const rotor = $("treasure-rotor");
  if (!spin || !rotor) return;
  const frame = () => {
    if (!rotor.isConnected) return;
    const elapsed = Date.now() + clockOffset - spin.startedAt;
    const progress = elapsed / (spin.endsAt - spin.startedAt);
    // Motion can be reduced without revealing the result before the server settles.
    rotor.style.setProperty("--loot-angle", reduced ? "0deg" : `${treasureWheelAngle(spin.index, progress)}deg`);
    if (progress < 1) requestAnimationFrame(frame);
  };
  frame();
}
function renderEncounter(g: Game, player: Player) {
  const node = player.pos;
  const { kind, name } = MAP[node];
  const town = g.towns[node];
  const rivals = kind === "town" || kind === "forest"
    ? g.players.filter((rival) => rival.id !== player.id && rival.pos === node && rival.recoveryTurns === undefined &&
      !pendingBattleFor(g,rival.id))
    : [];
  const card = (title: string, face: string, detail: string, reward: string,
    command: string, style: string, extra = "", disabled = false) =>
    button(
      `${face}<span class="encounter-copy"><strong>${title}</strong><small>${detail}</small><span>${reward}</span></span>`,
      command,
      `class="encounter-card ${style}" ${extra}`,
      disabled,
    );
  const choices: string[] = [];
  if (town?.owner === player.id) {
    const cost = town.level * 180;
    choices.push(card("อัปเกรดเมือง", combatPortrait("guardian", "town"),
      `เมืองของคุณ · ระดับ ${town.level}`, town.level >= 3 ? "เต็มระดับแล้ว" : `${cost} เหรียญ · รายได้เพิ่ม`,
      "upgrade", "hunt-card", "", town.level >= 3 || player.coins < cost));
  } else {
    const invaded = g.cityBoss?.node === node;
    const foe = pveOpponent(g, kind === "boss" ? "boss" : kind === "town" ? cityEncounter(g, node) : "monster", node);
    const title = kind === "boss" ? "ท้าราชามังกร" : kind === "town" ? (invaded ? "ปราบบอสยึดเมือง" : "ชิงเมือง") : "ล่ามอนสเตอร์";
    const locked = kind === "boss" && !canChallengeBoss(player);
    const prize = kind === "boss" ? (locked ? `ต้องเลเวล ${BOSS_MIN_LEVEL} + ตราผู้ท้าชิง · ล่า ${Math.min(3, player.monsterWins ?? 0)}/3` : `ตราพร้อม · โค่นบอสแล้วชนะเกม · ${bossPhase(foe.hp, foe.maxHp)}`) :
      `ชนะ +${foe.coins} เหรียญ · +${foe.xp} XP${kind === "town" ? " · ยึดเมือง" : ""}`;
    choices.push(card(title, combatPortrait(foe.art, "fang"),
      `${foe.name} · HP ${foe.hp}/${foe.maxHp} · ATK ${foe.attack}${kind === "boss" ? ` · DEF ${foe.defense}` : ""}`,
      prize, "challenge", kind === "boss" || invaded ? "hunt-card final-boss-card" : "hunt-card", "", locked));
  }
  for (const rival of rivals) {
    choices.push(card("ท้าดวลผู้เล่น", combatPortrait(rival.job, "sword"),
      `${esc(rival.name)} · เลเวล ${rival.level} · HP ${rival.hp}/${maxHp(rival)}`,
      `ชนะ +${duelReward(rival)} เหรียญ`, "challenge", "duel-card", `data-target="${esc(rival.id)}"`));
  }
  const toll = town && town.owner !== player.id ? Math.min(player.coins, townToll(player, town.level)) : undefined;
  choices.push(toll === undefined
    ? card("ผ่าน", combatPortrait(undefined, "arrow"), "เก็บพลังไว้เทิร์นถัดไป", "จบเทิร์น", "end", "pass-card")
    : card("จ่ายค่าผ่านทาง", combatPortrait(undefined, "coin"), "ผ่านโดยไม่เริ่มการต่อสู้", `จ่าย ${toll} เหรียญ`, "pay", "pass-card"));
  return `<div class="encounter-heading"><h2>${esc(name)}</h2><span>${TOWN_LANDMARKS[node] ?? DISTRICTS[MAP[node].district]} · ช่อง ${node + 1}${rivals.length ? ` · พบคู่แข่ง ${rivals.length} คน` : ""}</span></div>${kind === "forest" ? regionMarkup(g,player,node) : ""}${townServiceMarkup(g, player)}${kind === "boss" ? bossContributionMarkup(g) : ""}<div class="encounter-options">${choices.join("")}</div>`;
}
function controls(g: Game, p: Player) {
  const end = button(`จบเทิร์น ${icon("arrow")}`, "end", 'class="secondary"');
  if (g.phase === "treasure") return renderTreasure(g, true);
  if (g.phase === "roll")
    return `<button class="boss-entry-summary" data-cmd="boss-readiness">${icon("crown")}<span>${canChallengeBoss(p) ? "เงื่อนไขท้าบอสครบแล้ว" : `ท้าบอสยังขาด${p.level < BOSS_MIN_LEVEL ? `เลเวล ${BOSS_MIN_LEVEL}` : ""}${p.level < BOSS_MIN_LEVEL && (p.sigils ?? 1) < 1 ? " และ " : ""}${(p.sigils ?? 1) < 1 ? "ตราผู้ท้าชิง" : ""}`}<small>ดูเงื่อนไขและสิ่งที่ควรเตรียม ${icon("arrow")}</small></span></button>${regionMarkup(g,p,p.pos)}${p.level >= 3 && p.jobPath === undefined ? jobPathChoices(p, true) : ""}<div class="roll-content"><div class="die">${icon("dice")}</div><div><h2>โชคชะตาอยู่ในมือคุณ</h2><p>ใช้ไอเทมก่อนทอย หรือทอยแล้วเลือกเส้นทาง</p></div>${button("ทอยลูกเต๋า", "roll", 'class="primary roll-button"')}</div>`;
  if (g.phase === "move") {
    const choices = g.destinations.map((id) => {
      const wounded = g.wounded?.[id];
      const hazard = routeDanger(g,p,routeTo(p.pos,id,g.dice) ?? []);
      const injury = wounded ? `<small class="destination-hp">HP ${wounded.hp}/${wounded.maxHp}</small>` : "";
      return button(`<span class="destination-id">${id + 1}</span><span>${esc(MAP[id].name)}${id === g.cityBoss?.node ? " · ถูกบุก" : ""}${hazard ? '<small class="route-hazard-label">มีกลแกล้งบนเส้นทาง</small>' : ""}${injury}</span>`,
        "move", `data-node="${id}" aria-pressed="${destinationPreview === id}" class="destination${id === g.cityBoss?.node ? " invaded-destination" : id === BOSS_TILE_ID ? " boss-destination" : ""}"`);
    });
    const node = destinationPreview;
    const path = node === undefined ? undefined : routeOptions(p.pos,node,g.dice)[destinationRoute];
    const preview = node !== undefined && path && g.destinations.includes(node) ? `<div class="move-preview">
      <div><strong>${esc(MAP[node].name)}</strong>${destinationFactsMarkup(g,p,node,path)}<details class="region-details"><summary>ข้อมูลภูมิภาค</summary>${regionMarkup(g,p,node)}</details>${routeChoiceMarkup(g,p,node,destinationRoute)}
      <div class="route-steps" aria-label="ลำดับช่องที่เดินผ่าน">${[p.pos, ...path].map((id) => `<span>#${id + 1}</span>`).join('<span aria-hidden="true">›</span>')}</div></div>
      ${button(`เดินไปช่อง ${node + 1} ${icon("arrow")}`, "confirm-move", 'id="confirm-destination" class="primary"')}</div>` : "";
    return `<div class="move-content"><div class="dice-number">${g.dice}</div><div><h3>เดินได้ ${g.dice} ช่อง</h3><p>เลือกช่องเพื่อดูเส้นทางและสิ่งที่รออยู่</p></div></div><div class="destinations">${choices.join("")}</div>${preview}`;
  }
  if (g.phase === "shop")
    return `<div class="shop-heading"><h2>${icon("bag")} ร้านพเนจร</h2><span>${icon("coin")} ${p.coins.toLocaleString()} เหรียญ</span></div><h3 class="catalog-heading">อุปกรณ์และไอเทม</h3><div class="shop-grid">${(
      ["weapon", "armor", ...Object.keys(ITEMS)] as const
    )
      .map((k) => {
        const equip = k === "weapon" || k === "armor";
        const item = k as Item;
        const price = equip ? (p[k] + 1) * 180 : ITEMS[item].price;
        const label = equip
          ? k === "weapon"
            ? "อัปเกรดอาวุธ"
            : "อัปเกรดเกราะ"
          : ITEMS[item].name;
        return button(
          `${icon(k === "weapon" ? "sword" : k === "armor" ? "shield" : "bag")}<span>${label}<small>${equip ? `ระดับ ${p[k]}/3` : ITEMS[item].description}</small></span><b>${price} ◉</b>`,
          "buy",
          `data-item="${k}" class="shop-item"`,
          p.coins < price || (equip ? p[k] >= 3 : p.items.length >= 4),
        );
      })
      .join("")}</div>${enchantmentShop(p)}${relicShopMarkup(p)}`;
  if (g.phase === "encounter") return renderEncounter(g, p);
  const fate = g.lastLandingEvent;
  if (g.phase === "end" && fate?.kind === "fate")
    return `<div class="end-content fate-result"><span class="encounter-icon">${icon("star")}</span><div><h3>โชคชะตา · ${esc(fate.name)}</h3><p>${esc(fate.detail)}</p></div>${end}</div>`;
  return `<div class="end-content"><span class="encounter-icon">${icon(g.lastExchange?.result ? "sword" : "star")}</span><div><h3>${esc(g.lastExchange?.result ? "ผลการต่อสู้" : g.lastLandingEvent?.name ?? "การเดินทางครั้งนี้สิ้นสุดแล้ว")}</h3><p>${esc(g.lastExchange?.result ?? g.lastLandingEvent?.detail ?? g.lastEvent)}</p></div>${end}</div>`;
}
function renderResults(g: Game) {
  $("actions").innerHTML = "";
  const ranks = rankings(g);
  const winners = ranks.filter((p) => p.rank === 1).map((p) => esc(p.name)).join(" และ ");
  const subtitle = g.bossWinner ? `${winners} โค่นราชามังกรที่ลานปลายทาง` :
    `ครบเวลา · ${winners} ครองเกาะอรุณด้วยทรัพย์สินสูงสุด`;
  $("overlay").innerHTML =
    `<section class="result-panel"><div class="result-crown">${icon("crown")}</div><div class="eyebrow">A NEW RULER RISES</div><h1>${g.bossWinner ? "ราชามังกรถูกโค่น!" : "มงกุฎมีเจ้าของแล้ว"}</h1><p>${subtitle}</p>${bossContributionMarkup(g)}<div class="result-table">${ranks.map((r) => `<div><b class="rank">${r.rank === 1 ? "♛" : r.rank}</b><strong>${esc(r.name)}</strong><span>${r.wealth.toLocaleString()} <small>ทรัพย์สิน</small></span></div>`).join("")}</div><p class="hint">${room?.platform ? esc(room.delivery ?? "กำลังเตรียมส่งผล") : "ทรัพย์สินในเกมไม่ใช่เหรียญบัญชี NAKALITE"}</p>${!room?.platform && room?.host === network.id ? button("เล่นอีกรอบ", "rematch", 'class="primary"') : ""} ${button(room?.platform ? "กลับ NAKALITE" : "ออกจากห้อง", "leave", 'class="secondary"')}</section>`;
}
function updateClock() {
  const prepareClock = $("platform-prepare-clock");
  if (room?.waitingUntil && prepareClock)
    prepareClock.textContent = formatTime(room.waitingUntil - Date.now() - clockOffset);
  if (!room?.game) return;
  const g = room.game;
  const duel = g.battle?.kind === "pvp";
  const now = g.treasureSpin?.startedAt ?? (duel ? g.battle?.pauseStartedAt : undefined) ?? Date.now() + clockOffset;
  for (const [id, deadline] of [["match-clock", g.deadline], ["turn-clock", g.turnEnds]] as const) {
    const timer = $(id);
    if (!timer) continue;
    timer.textContent = duel && id === "turn-clock" ? "รอเลือก" : formatTime(deadline - now);
    timer.classList.toggle("clock-paused", !!g.treasureSpin || duel);
  }
  if (g.battle && $("battle-clock")) {
    const seconds = Math.max(0, Math.ceil((g.battle.deadline - now) / 1000));
    $("battle-clock").textContent = `เหลือ ${seconds} วิ`;
    $("battle-clock").classList.toggle("urgent", seconds <= 3);
  }
}
setInterval(updateClock, 200);
function skillCards(g: Game) {
  const player = g.players.find((p) => p.id === network.id);
  if (!player) return "";
  const canSpend = g.phase === "roll" && g.players[g.turn].id === player.id;
  const cards = SKILL_TREE[player.job].map((skill, index) => {
    const slot = index as SkillSlot;
    const rank = skillRank(player, slot);
    const locked = player.level < skill.unlock;
    const info = pathTrainingSkill(player,slot);
    const badge = locked ? `ปลดที่เลเวล ${skill.unlock}` : `แรงก์ ${rank}/3`;
    const nextDescription = rank < 3 ? pathTrainingSkill(player,slot,rank+1).description ?? describeSkill(skill.ranks[rank]) : "";
    const next = rank < 3 && !locked
      ? `<small>แรงก์ถัดไป · เลเวล ${skill.unlock + rank} · ${esc(nextDescription)}</small>`
      : "";
    return `<article class="skill-card"><div><strong>${esc(info.name)}</strong><span>${badge}</span></div><p>${esc(info.description ?? describeSkill(skill.ranks[rank - 1]))}</p>${next}${button("อัปสกิล · 1 แต้ม", "skill-upgrade", `data-skill="${slot}" class="secondary"`, !canSpend || !canUpgradeSkill(player, slot))}</article>`;
  });
  return `${playerBuildMarkup(player)}${jobPathChoices(player, canSpend)}<p>${JOBS[player.job].name} · เลเวล ${player.level} · มี ${skillPoints(player)} แต้ม</p>${cards.join("")}<p>อัปสกิลก่อนทอยในเทิร์นของคุณ · ท่าที่ใช้พัก 1 ยก · สลับใช้อีกท่า โจมตี หรือป้องกันได้</p>`;
}
function closeGameDialogs() {
  $("tools").querySelector(".tool-menu")?.removeAttribute("open");
  document.querySelectorAll<HTMLDialogElement>("dialog.help-dialog[open]").forEach(dialog => dialog.close());
}
function inspectTile(node: number) {
  const game = room?.game;
  const own = game?.players.find(p=>p.id===network.id);
  if (!game || !own || !MAP[node] || game.phase === "finished") return;
  tileDialog?.close();
  inspectedNode = node;
  tileDialog = openDialog(inspectionMarkup(game,own,node));
}
function openDialog(content: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "help-dialog";
  dialog.innerHTML =
    `<div class="dialog-content">${content}</div>` +
    '<form method="dialog"><button class="primary wide">ปิดหน้าต่าง</button></form>';
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  const heading = dialog.querySelector<HTMLElement>("h2");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus({preventScroll:true});
  return dialog;
}
document.addEventListener("change", (e) => {
  const target = e.target;
  if (target instanceof HTMLSelectElement && target.hasAttribute("data-path-option")) {
    const game = room?.game;
    const player = game?.players.find(p => p.id === network.id);
    if (game && player) {
      const selected = selectedPathOption(player,target.value as PathOption);
      if (selected) pathSelections.set(pathSelectionKey(game,player),selected);
    }
  }
  if (target instanceof HTMLSelectElement && target.id === "lobby-job")
    network.send({ type: "job", job: target.value });
  if (target instanceof HTMLInputElement && target.name === "job" && target.checked && validJob(target.value))
    $("home-job-details").innerHTML = homeJobDetails(target.value);
});
document.addEventListener("error", (e) => {
  if (e.target instanceof HTMLImageElement && e.target.closest(".platform-avatar"))
    e.target.remove();
}, true);
document.addEventListener("click", async (e) => {
  const el = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-cmd]");
  if (!el || el.disabled) return;
  const cmd = el.dataset.cmd;
  const toolMenu = el.closest<HTMLDetailsElement>(".tool-menu");
  if (toolMenu) {
    toolMenu.open = false;
    toolMenu.querySelector<HTMLElement>("summary")?.focus({preventScroll:true});
  }
  const g = room?.game;
  const me = g?.players.find((p) => p.id === network.id);
  switch (cmd) {
    case "map-size":
      if (!g || g.phase === "finished") break;
      mapExpanded = !mapExpanded;
      render();
      break;
    case "inspect-tile":
      inspectTile(Number(el.dataset.node));
      break;
    case "inspect-destination": {
      const node = Number(el.dataset.node);
      if (!g || !me || wheel.spinning || g.phase !== "move" || g.players[g.turn].id !== me.id || !g.destinations.includes(node)) break;
      if (destinationPreview !== node) destinationRoute = 0;
      destinationPreview = node;
      mapExpanded = false;
      tileDialog?.close();
      mapDialog?.close();
      board?.previewDestination(node,routeOptions(me.pos,node,g.dice)[destinationRoute]);
      render();
      $("confirm-destination")?.focus();
      break;
    }
    case "boss-readiness":
      if (g && me) bossDialog = openDialog(bossReadinessMarkup(g,me));
      break;
    case "bag":
      if (g && me) bagDialog = openDialog(bagMarkup(g,me));
      break;
    case "players":
      if (g) playersDialog = openDialog(`<h2 tabindex="-1" autofocus>นักผจญภัย</h2><div class="players-panel">${playerCardsMarkup(g)}</div>`);
      break;
    case "back-to-platform":
      bridge("leave");
      break;
    case "platform-select-job": {
      const seat = room?.seats.find((p) => p.id === network.id);
      if (!room?.platform || g || !seat || seat.ready || !validJob(el.dataset.job)) break;
      selectedPlatformJob = el.dataset.job;
      document.querySelectorAll<HTMLButtonElement>(".platform-job").forEach((card) => {
        card.setAttribute("aria-pressed", String(card === el));
      });
      document.querySelector<HTMLButtonElement>('[data-cmd="platform-confirm-job"]')!.disabled = false;
      break;
    }
    case "platform-confirm-job": {
      const seat = room?.seats.find((p) => p.id === network.id);
      if (room?.platform && !g && seat && !seat.ready && selectedPlatformJob)
        network.send({ type: "job", job: selectedPlatformJob });
      break;
    }
    case "create":
    case "join": {
      const name = ($("name") as HTMLInputElement).value;
      localStorage.setItem("crownfall-name", name);
      const job = (
        document.querySelector('input[name="job"]:checked') as HTMLInputElement
      ).value;
      network.send({
        type: cmd,
        name,
        job,
        code: cmd === "join" ? invitedRoom : undefined,
      });
      break;
    }
    case "start":
    case "rematch":
      network.send({ type: cmd });
      break;
    case "ready":
      network.send({
        type: "ready",
        ready: !room?.seats.find((p) => p.id === network.id)?.ready,
      });
      break;
    case "add-bot":
    case "remove-bot":
      network.send({ type: "bot", add: cmd === "add-bot" });
      break;
    case "leave":
      if (
        room?.game &&
        room.game.phase !== "finished" &&
        !confirm("ออกจากเกม? บอทจะเล่นแทนจนจบแมตช์ หากแค่ต้องการพักให้เปิดหน้านี้ค้างไว้")
      )
        return;
      if (room?.platform) {
        bridge("leave");
        if (parent === window) toast("เปิดเกมนี้ผ่าน NAKALITE เพื่อกลับ lobby");
      } else network.send({ type: "leave" });
      break;
    case "copy": {
      if (!room || room.platform) break;
      const url = new URL(location.href);
      url.searchParams.set("room", room.code);
      url.hash = "";
      try {
        await navigator.clipboard.writeText(url.toString());
        toast("คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย");
      } catch {
        const dialog = openDialog(`<h2>ลิงก์เชิญเข้าห้อง</h2><input aria-label="ลิงก์เชิญ" readonly value="${esc(url.toString())}">`);
        dialog.querySelector("input")?.select();
      }
      break;
    }
    case "roll":
    case "end":
    case "pay":
    case "upgrade":
    case "retreat":
    case "openTreasure":
      sendAction({ type: cmd });
      break;
    case "move":
      previewMove(Number(el.dataset.node));
      break;
    case "confirm-move":
      if (destinationPreview !== undefined) sendAction({ type: "move", node: destinationPreview,path:g ? routeOptions(me!.pos,destinationPreview,g.dice)[destinationRoute] : undefined });
      break;
    case "move-route": {
      if(!g || !me || destinationPreview===undefined)break;
      const index=Number(el.dataset.route);
      const path=routeOptions(me.pos,destinationPreview,g.dice)[index];
      if(!path)break;
      destinationRoute=index;
      board?.previewDestination(destinationPreview,path);
      render();
      break;
    }
    case "map-guide":
      if(g&&me)mapDialog=openDialog(regionalGuide(g,me));
      break;
    case "challenge":
      sendAction({ type: "challenge", target: el.dataset.target });
      break;
    case "quests":
      if (g && me) questDialog = openDialog(questPanel(g,me,g.players[g.turn].id===me.id&&g.phase === "roll"));
      break;
    case "accept-contract":
      sendAction({type:"acceptContract",kind:el.dataset.kind as "bounty" | "hunt"});
      break;
    case "buy-enchantment":
      sendAction({type:"buyEnchantment",slot:el.dataset.slot as "weapon" | "armor",effect:el.dataset.effect!});
      break;
    case "skills":
      if (g) skillsDialog = openDialog(`<h2>สกิลอาชีพ</h2><div class="skill-cards">${skillCards(g)}</div>`);
      break;
    case "skill-upgrade":
      sendAction({ type: "upgradeSkill", skill: Number(el.dataset.skill) as SkillSlot });
      break;
    case "path-action":
      sendAction({type:"pathAction",command:el.dataset.action as PathWorldCommand,
        node:el.dataset.node === undefined ? undefined : Number(el.dataset.node),target:el.dataset.target});
      break;
    case "fight":
      sendAction({
        type: "fight",
        option: g && me ? selectedPathOption(me,pathSelections.get(pathSelectionKey(g,me))) : undefined,
        choice: el.dataset.choice as "attack" | "guard" | "skill" | "break",
        exchange: g?.battle?.exchange,
        skill: el.dataset.skill === undefined ? undefined : Number(el.dataset.skill) as SkillSlot,
      });
      break;
    case "choose-path":
      sendAction({ type: "choosePath", path: Number(el.dataset.path) as 0 | 1 });
      break;
    case "buy-relic":
      sendAction({ type: "buyRelic", relic: el.dataset.relic as Relic });
      break;
    case "town-service":
      sendAction({ type: "townService", service: el.dataset.service!,
        target: el.dataset.target === undefined ? undefined : Number(el.dataset.target) });
      break;
    case "buy":
      sendAction({
        type: "buy",
        item: el.dataset.item as Item | "weapon" | "armor",
      });
      break;
    case "item": {
      const item = el.dataset.item as Item;
      if (!g || !me || g.phase !== "roll" || g.players[g.turn].id !== me.id || g.usedItem || !me.items.includes(item)) break;
      bagDialog?.close();
      pendingItem = item;
      if (item === "potion" || item === "ward") sendAction({type:"item",item});
      else if (item === "dice") itemDialog = openDialog(`<h2>เลือกลูกเต๋าชะตา</h2><div class="choice-row">${[1,2,3,4,5,6].map(n=>button(String(n),"dice-item",`data-value="${n}" class="secondary"`)).join("")}</div>`);
      else if (g && me) itemDialog = openDialog(`<div class="item-target-panel">${prankTargetMarkup(g,me,item)}</div>`);
      break;
    }
    case "use-prank":
      sendAction({type:"item",item:el.dataset.item as Item,target:el.dataset.target,
        node:el.dataset.node === undefined ? undefined : Number(el.dataset.node)});
      el.closest("dialog")?.close();
      break;
    case "dice-item":
      sendAction({
        type: "item",
        item: "dice",
        value: Number(el.dataset.value),
      });
      el.closest("dialog")?.close();
      break;
    case "curse-item":
      sendAction({ type: "item", item: "curse", target: el.dataset.target });
      el.closest("dialog")?.close();
      break;
    case "sound":
      sound = setSound(!sound);
      renderTools();
      break;
    case "camera":
      board?.reset();
      break;
    case "motion":
      reduced = !reduced;
      board?.reduce(reduced);
      combatStage.reduce(reduced);
      if (reduced) wheel.skip();
      renderTools();
      break;
    case "help":
      openDialog(
        `<div class="eyebrow">HOW TO PLAY</div><h2>ครองเมือง ชิงมงกุฎ</h2><p>ทอยลูกเต๋า แล้วเลือกช่องปลายทางที่เรืองแสง ด่านอสูรและกับดักทำงานเมื่อเดินผ่าน ส่วนบริการใช้เมื่อหยุดลงช่อง</p><ol><li>ชนะผู้พิทักษ์เพื่อยึดเมือง รับรายได้เมื่อเริ่มรอบใหม่</li><li>แวะร้านซื้ออาวุธ เกราะ และไอเทม ใช้ไอเทมได้หนึ่งชิ้นก่อนทอย</li><li>ได้แต้มสกิลทุกครั้งที่ขึ้นเลเวล ใช้แต้มก่อนทอย สกิลแต่ละท่าใช้แล้วพัก 1 ยก สลับอีกท่าเพื่อทำคอมโบ</li><li>เมื่อตาย สุ่มพักที่ปราสาท 1–3 เทิร์นของตัวเอง เสียเงิน 10% และฟื้น HP เต็มเมื่อกลับมา</li><li>สู้ไม่จบ ผู้พิทักษ์ มอนสเตอร์ และบอสจะคง HP ที่เหลือไว้</li><li>เลเวล 3 เลือกสายพัฒนาได้ก่อนทอย สวมเครื่องรางจากร้านพเนจรได้ครั้งละหนึ่งชิ้น</li><li>ล่ามอนสเตอร์ครบ 3 ครั้งหรือปราบบอสเมืองเพื่อรับตราผู้ท้าชิง เมื่อเลเวล 3 และมีตราให้ท้าราชามังกรที่ช่อง 36 ผู้โค่นบอสชนะทันที ทุกดาเมจจริงรับ 1 เหรียญ</li><li>ทลายการ์ดชนะการตั้งรับ แต่โดนโจมตีปกติแรงขึ้น อ่านท่าเตือนของศัตรูก่อนเลือก</li><li>เมืองแต่ละแห่งมีบริการเฉพาะ เจ้าของได้รับส่วนลด 50% ดูยอดรวมก่อนยืนยัน</li></ol><p>ต่อสู้ครั้งละ 3 ยก หากยังไม่จบจะบังคับสู้ต่อในเทิร์นถัดไป การดวลผู้เล่นรอให้ทั้งสองฝ่ายเลือกโดยหยุดเวลาเทิร์นและเวลาแมตช์ เทิร์นทั่วไปมีเวลา 2 นาที หมดเวลาเกมจะเดินให้ ถ้ายังไม่มีผู้ปราบบอสเมื่อครบ 55 นาที จัดอันดับตามทรัพย์สิน</p><p>ลากแผนที่เพื่อหมุน · scroll/pinch เพื่อซูม · ปุ่ม ◈ คืนมุมกล้อง</p>`,
      );
      break;
  }
});
renderTools();
render();
bridge("ready");
