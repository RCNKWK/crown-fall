import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BOSS_TILE_ID, MAP, routeTo } from "../../shared/map.ts";
import { COLORS, type CombatExchange, type Game } from "../../shared/types.ts";
import { sameTurn } from "./wheel.ts";
import { buildLandscape, buildRoad } from "./board-world.ts";
import { HeroFigure } from "./board-figures.ts";
import { BossFigure } from "./board-bosses.ts";
import { pveOpponent } from "../../shared/encounters.ts";
import { buildTileLandmark } from "./board-landmarks.ts";
import { TOWN_SERVICES } from "../../shared/town-services.ts";
import { BoardLabels } from "./board-labels.ts";
import { recoveryText } from "./ui.ts";
import {TownDetails} from "./board-town-details.ts";
import {buildRegionDetails} from "./board-atmosphere.ts";
import {fitBoardCamera} from "./board-framing.ts";

const STEP_MS = 280;
const FLOOR_Y = 1.1;
interface Walk {
  points: THREE.Vector3[];
  startedAt: number;
}


export class BoardScene {
  private scene = new THREE.Scene();
  private bossMarker = new BossFigure("dragon");
  private cityBossMarker = new BossFigure("golem");
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private labels: BoardLabels;
  private viewerId = "";
  private nodes: THREE.Mesh[] = [];
  private tileInlays: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private landmarks = new Map<number, THREE.Group>();
  private beacons: { ring: THREE.Group; label: THREE.Sprite }[] = [];
  private route = new THREE.Group();
  private routePreview = new THREE.Group();
  private routeOwner?: string;
  private routeUntil = Infinity;
  private heroes = new Map<string, HeroFigure>();
  private walks = new Map<string, Walk>();
  private landscape?: ReturnType<typeof buildLandscape>;
  private animateRegions?: ReturnType<typeof buildRegionDetails>;
  private townDetails=new Map<number,TownDetails>();
  private flags = new Map<number, THREE.Mesh>();
  private game?: Game;
  private target: number[] = [];
  private inspecting = false;
  inspectMode(value: boolean) { this.inspecting = value; }
  private time = 0;
  private reduced = false;
  private ray = new THREE.Raycaster();
  private prevPos = new Map<string, number>();
  private clash?: { exchange: CombatExchange; startedAt: number };
  constructor(
    private host: HTMLElement,
    private select: (id: number) => void,
    private inspect: (id: number) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    host.append(this.renderer.domElement);
    this.labels = new BoardLabels(host);
    this.scene.background = new THREE.Color("#102e42");
    this.scene.fog = new THREE.Fog("#179092", 73, 130);
    this.camera.position.set(27, 45, 36);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.55, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 22;
    this.controls.maxDistance = 90;
    this.controls.maxPolarAngle = Math.PI / 2.7;
    this.controls.minPolarAngle = 0.25;
    this.controls.enablePan = false;
    this.scene.add(new THREE.HemisphereLight("#f4f0e2", "#48788a", 2.4));
    const sun = new THREE.DirectionalLight("#fff0cd", 2.8);
    sun.position.set(-15, 30, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.normalBias = 0.06;
    this.scene.add(sun);
    this.build();
    this.buildBossMarker();
    this.buildCityBossMarker();
    this.scene.add(this.route, this.routePreview);
    const layoutObserver=new ResizeObserver(() => this.resize());
    layoutObserver.observe(host);
    layoutObserver.observe(document.getElementById("actions")!);
    layoutObserver.observe(document.getElementById("roster")!);
    this.resize();
    let down = { x: 0, y: 0 };
    this.renderer.domElement.addEventListener(
      "pointerdown",
      (e) => (down = { x: e.clientX, y: e.clientY }),
    );
    this.renderer.domElement.addEventListener("pointerup", (e) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          (-(e.clientY - rect.top) / rect.height) * 2 + 1,
        ),
        this.camera,
      );
      const badge = this.ray.intersectObjects(
        this.target.map((id) => this.beacons[id].label),
      )[0];
      const models = MAP.flatMap(({id}) => {
        const landmark = this.landmarks.get(id);
        const model = landmark?.visible ? [landmark] : [];
        if (id === this.game?.cityBoss?.node) model.push(this.cityBossMarker);
        return model;
      });
      const hit = badge ?? this.ray.intersectObjects([...this.nodes, ...models], true)[0];
      const node = hit?.object.userData.node;
      if (Number.isInteger(node) && MAP[node]) {
        if (!this.inspecting && this.target.includes(node)) this.select(node);
        else this.inspect(node);
      }
    });
    this.renderer.setAnimationLoop(() => this.frame());
  }
  private material(color: string | number) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.86,
      flatShading: true,
    });
  }
  private mesh(
    geometry: THREE.BufferGeometry,
    color: string | number,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = this.scene,
  ) {
    const m = new THREE.Mesh(geometry, this.material(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  private build() {
    this.landscape = buildLandscape(this.scene);
    this.animateRegions = buildRegionDetails(this.scene);
    for (const node of MAP) {
      for (const other of node.links) {
        if (other > node.id) buildRoad(this.scene, node, MAP[other]);
      }
      const colors = {
        castle: "#e4c991",
        town: "#e7ca87",
        shop: "#b298c8",
        heal: "#92d0ba",
        treasure: "#e1af5b",
        event: "#a7bce1",
        boss: "#af627f",
        forest: "#c1c8a3",
      };
      const tile = this.mesh(
        new THREE.CylinderGeometry(0.54, 0.6, 0.21, 8),
        colors[node.kind],
        node.x,
        0.97,
        node.z,
      );
      const tileInset = this.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.025, 8),
        node.kind === "forest" ? "#93aa9d" : "#e8dfba", node.x, 1.086, node.z);
      tileInset.castShadow = false;
      this.tileInlays.push(tileInset);
      tile.userData.node = node.id;
      this.nodes.push(tile);
      const label = this.numberLabel(node.id + 1, node.x, node.z);
      this.scene.add(label);
      const ring = new THREE.Group();
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(node.x, 1.13, node.z);
      for (const [inside, outside, opacity] of [
        [0, 0.55, 0.35],
        [0.53, 0.65, 1],
        [0.65, 0.82, 0.25],
      ]) {
        ring.add(new THREE.Mesh(
          new THREE.RingGeometry(inside, outside, 32),
          new THREE.MeshBasicMaterial({
            color: opacity === 1 ? "#b1ffff" : "#49e6f4",
            toneMapped: false,
            transparent: opacity < 1,
            depthWrite: opacity === 1,
            opacity,
          }),
        ));
      }
      const badge = this.numberLabel(node.id + 1, node.x, node.z, "#9efbff");
      badge.userData.node = node.id;
      ring.visible = false;
      badge.visible = false;
      this.scene.add(ring, badge);
      this.beacons.push({ ring, label: badge });
      const landmark = buildTileLandmark(this.scene, node);
      if (landmark) {
        this.registerLandmark(node.id, landmark.root);
        const place = `place:${node.id}`;
        this.labels.add(place, node.name, landmark.root.position, node.kind === "town" ? 2.22 : 1.52);
        this.labels.setVisible(place, node.kind === "town");
        this.labels.setPlaceService(place, TOWN_SERVICES[node.id]?.name);
        if (landmark.flag) this.flags.set(node.id, landmark.flag);
        if (landmark.details) this.townDetails.set(node.id,landmark.details);
      } else if (node.kind === "forest") {
        const place = `place:${node.id}`;
        this.labels.add(place,node.name,new THREE.Vector3(node.x,0.85,node.z),1.5);
        this.labels.setVisible(place,false);
      }
    }
    this.buildCastle();
  }
  private registerLandmark(id: number, model: THREE.Group) {
    this.landmarks.set(id, model);
    model.traverse((part) => { part.userData.node = id; });
  }
  private buildCastle() {
    const { x, z } = MAP[0];
    const castle = new THREE.Group();
    castle.position.set(x + 0.1, 0.85, z - 1.28);
    this.scene.add(castle);
    this.labels.add("place:0", MAP[0].name, castle.position, 3.18);
    this.mesh(new THREE.BoxGeometry(2.05, 1.36, 1.15), "#d5c9a8", 0, 0.78, 0, castle);
    this.mesh(new THREE.BoxGeometry(1.15, 2.27, 0.94), "#cdbd9e", 0, 1.15, -0.35, castle);
    const keepRoof = this.mesh(new THREE.ConeGeometry(0.82, 0.85, 4),
      "#2b6173", 0, 2.63, -0.35, castle);
    keepRoof.rotation.y = Math.PI / 4;
    for (const x of [-0.91, 0.91]) {
      this.mesh(new THREE.CylinderGeometry(0.38, 0.46, 1.54, 8),
        "#eee0ba", x, 0.82, 0.13, castle);
      this.mesh(new THREE.ConeGeometry(0.56, 0.83, 8), "#366b7b", x, 1.91, 0.13, castle);
      this.mesh(new THREE.OctahedronGeometry(0.094), "#efc375", x, 2.33, 0.13, castle);
      this.mesh(new THREE.BoxGeometry(0.105, 0.22, 0.03), "#705747", x, 1.31, 0.47, castle);
    }
    this.mesh(new THREE.BoxGeometry(0.48, 0.74, 0.07), "#674b38", 0, 0.39, 0.59, castle);
    this.mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 9), "#674b38", 0, 0.73, 0.59, castle)
      .rotation.x = Math.PI / 2;
    this.mesh(new THREE.BoxGeometry(0.31, 0.4, 0.03), "#b88b51", 0, 1.1, 0.59, castle);
    this.registerLandmark(0, castle);
  }
  private buildBossMarker() {
    const site = MAP[BOSS_TILE_ID];
    const boss = this.bossMarker;
    boss.position.set(site.x, 1.12, site.z);
    boss.rotation.y = 0.42;
    this.scene.add(boss);
    this.labels.add("boss", "ราชามังกร", boss.position, 3.1, { boss: true });
    this.registerLandmark(BOSS_TILE_ID, boss);
  }
  private buildCityBossMarker() {
    const golem = this.cityBossMarker;
    golem.rotation.y = 0.42;
    golem.visible = false;
    this.scene.add(golem);
    this.labels.add("city-boss", "โกเลมทมิฬ", golem.position, 2.65, { boss: true });
    this.labels.setVisible("city-boss", false);
  }
  private numberLabel(value: number, x: number, z: number, accent?: string) {
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const ctx = c.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(48, 48, 42, 0, Math.PI * 2);
    ctx.fillStyle = accent ? "#10272e" : "rgba(24,38,44,0.72)";
    ctx.fill();
    ctx.lineWidth = accent ? 8 : 5;
    ctx.strokeStyle = accent ?? "rgba(252,226,167,0.85)";
    ctx.stroke();
    ctx.fillStyle = accent ?? "#fdf3d8";
    ctx.font = "700 52px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(value), 48, 51);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: !accent,
        toneMapped: !accent,
      }),
    );
    sprite.scale.setScalar(accent ? 1.2 : 0.74);
    sprite.position.set(x, accent ? 2.48 : 1.44, z);
    sprite.renderOrder = accent ? 7 : 5;
    return sprite;
  }
  private clearTrace(trace: THREE.Group) {
    for (const part of trace.children) {
      if (part instanceof THREE.Sprite) {
        part.material.map?.dispose();
        part.material.dispose();
      } else if (part instanceof THREE.Mesh) {
        part.geometry.dispose();
        part.material.dispose();
      }
    }
    trace.clear();
  }
  private clearRoute() {
    this.clearTrace(this.route);
    this.routeOwner = undefined;
    this.routeUntil = Infinity;
  }
  private showRoute(owner: string, start: number, path: number[]) {
    this.clearRoute();
    this.routeOwner = owner;
    this.drawTrace(this.route, start, path, "#ffdc7e", true);
  }
  private drawTrace(group: THREE.Group, start: number, path: number[], color: string, showSteps: boolean) {
    let from = MAP[start];
    for (const [i, id] of path.entries()) {
      const to = MAP[id];
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const trace = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.07, Math.hypot(dx, dz)),
        new THREE.MeshBasicMaterial({ color, toneMapped: false }),
      );
      trace.position.set((from.x + to.x) / 2, 1.17, (from.z + to.z) / 2);
      trace.rotation.y = Math.atan2(dx, dz);
      group.add(trace);
      if (showSteps) {
        const step = this.numberLabel(i + 1, to.x, to.z, "#ffe19a");
        if (i === path.length - 1) step.scale.setScalar(1.24);
        group.add(step);
      }
      from = to;
    }
  }
  previewDestination(node: number,selectedPath?:number[]) {
    this.clearTrace(this.routePreview);
    const game = this.game;
    const player = game?.players[game.turn];
    if (game?.phase !== "move" || player?.id !== this.viewerId || !this.target.includes(node)) return;
    const path = selectedPath ?? routeTo(player.pos, node, game.dice);
    if (path) this.drawTrace(this.routePreview, player.pos, path, "#7cf3df", false);
  }
  update(game?: Game, showDestinations = true, viewerId = this.viewerId) {
    this.viewerId = viewerId;
    const previous = this.game;
    this.game = game;
    if (game?.phase !== "move" || !showDestinations || !previous || !sameTurn(previous, game))
      this.clearTrace(this.routePreview);
    this.bossMarker.visible = !game?.bossWinner;
    this.labels.setVisible("boss", !game?.bossWinner);
    if (game && !game.bossWinner) {
      const dragon = pveOpponent(game, "boss", BOSS_TILE_ID);
      this.labels.setText("boss", `${dragon.name} · ${dragon.hp}/${dragon.maxHp} HP`);
    } else this.labels.setText("boss", "ราชามังกร");
    const invaded = game?.cityBoss?.node;
    this.cityBossMarker.visible = invaded !== undefined;
    this.labels.setVisible("city-boss", invaded !== undefined);
    if (game && invaded !== undefined) {
      const tile = MAP[invaded];
      const landmark = this.landmarks.get(invaded)?.position;
      const x = tile.x + (landmark ? (tile.x - landmark.x) * 0.45 : 0);
      const z = tile.z + (landmark ? (tile.z - landmark.z) * 0.45 : 0);
      this.cityBossMarker.position.set(x, 1.12, z);
      if (previous?.cityBoss?.node !== invaded)
        this.cityBossMarker.traverse((part) => { part.userData.node = invaded; });
      const golem = pveOpponent(game, "cityBoss", invaded);
      this.labels.setText("city-boss", `${golem.name} · ${golem.hp}/${golem.maxHp} HP`);
    }
    for (const node of MAP) {
      const wounded = game?.wounded?.[node.id];
      this.tileInlays[node.id].material.color.set(node.id === invaded ? "#f48a75" : wounded ? "#ec9b72" :
        node.kind === "forest" ? "#93aa9d" : "#e8dfba");
    }
    this.target = game?.phase === "move" && showDestinations ? game.destinations : [];
    this.beacons.forEach(({ ring, label }, id) => {
      ring.visible = label.visible = this.target.includes(id);
    });
    const currentTile = game?.players[game.turn]?.pos;
    const siteDescription = (node: number) => {
      const site = game?.pathSites?.find(site => site.node === node && site.charges > 0 && site.expiresRound > game.round);
      const owner = site && game?.players.find(player => player.id === site.owner);
      return site && owner ? `${site.kind === "shrine" ? "ศาลศรัทธา" : "พงไพร"} · ${owner.name} · เหลือ ${site.charges} ครั้ง` : "";
    };
    for (const node of MAP) {
      if (node.kind !== "town" && node.kind !== "castle") {
        const site = siteDescription(node.id);
        this.labels.setVisible(`place:${node.id}`, currentTile === node.id || !!site);
        this.labels.setPlaceDetail(`place:${node.id}`, site || undefined);
      }
    }
    if (game?.phase === "move" && previous?.phase !== "move") this.clearRoute();
    for (const [id, flag] of this.flags) {
      const owner = game?.towns[id]?.owner;
      const index = game?.players.findIndex((p) => p.id === owner) ?? -1;
      const player = game?.players[index];
      const color = player ? COLORS[index] : undefined;
      const level=game?.towns[id]?.level ?? (invaded===id ? game?.cityBoss?.level : 1) ?? 1;
      this.townDetails.get(id)?.update(level,index<0?undefined:index,id===invaded);
      flag.visible=id!==invaded;
      (flag.material as THREE.MeshStandardMaterial).color.set(color ?? "#e4d5ae");
      const place = `place:${id}`;
      if (id === invaded) this.labels.setPlaceDetail(place, `Lv.${level} · ไร้เจ้าของ · บอสบุก`, "#ffad8b");
      else if (player)
        this.labels.setPlaceDetail(place, `Lv.${level} · เจ้าของ ${player.name}${player.id === viewerId ? " (คุณ)" : ""}${game?.towns[id]?.ward ? ` · เกราะ ${game.towns[id].ward} HP` : ""}${siteDescription(id) ? ` · ${siteDescription(id)}` : ""}`, color);
      else {
        const wounded = game?.wounded?.[id];
        this.labels.setPlaceDetail(place, [wounded ? `ผู้พิทักษ์เหลือ ${wounded.hp} HP` : "",siteDescription(id)].filter(Boolean).join(" · ") || undefined);
      }
    }
    if (!game) {
      this.clash = undefined;
      this.heroes.forEach((hero, id) => {
        this.labels.remove(`hero:${id}`);
        this.scene.remove(hero);
        hero.dispose();
      });
      this.heroes.clear();
      this.walks.clear();
      this.prevPos.clear();
      this.clearRoute();
      return;
    }
    for (const [i, p] of game.players.entries()) {
      const group = game.players.filter((q) => q.pos === p.pos);
      const angle = group.indexOf(p) / group.length * Math.PI * 2;
      const radius = group.length === 1 ? 0 : group.length < 4 ? 0.68 : 1.01;
      const destination = new THREE.Vector3(
        MAP[p.pos].x + Math.cos(angle) * radius, FLOOR_Y,
        MAP[p.pos].z + Math.sin(angle) * radius,
      );
      let hero = this.heroes.get(p.id);
      const prev = this.prevPos.get(p.id);
      if (!hero) {
        hero = new HeroFigure(COLORS[i], p.job);
        hero.position.copy(destination);
        hero.rotation.y = 0.58;
        this.heroes.set(p.id, hero);
        this.scene.add(hero);
        this.labels.add(`hero:${p.id}`, p.name, hero.position, 1.99, { color: COLORS[i] });
      } else if (prev !== undefined && prev !== p.pos) {
        const recorded=game.lastMove;
        const path = recorded?.player===p.id && recorded.start===prev && recorded.path.at(-1)===p.pos &&
          recorded.revision>(previous?.revision??-1) ? recorded.path : previous?.phase === "move" &&
          sameTurn(previous, game) &&
          previous.players[previous.turn].id === p.id &&
          previous.destinations.includes(p.pos)
          ? routeTo(prev, p.pos, previous.dice)
          : undefined;
        this.walks.delete(p.id);
        if (this.routeOwner === p.id) this.clearRoute();
        if (path?.length) {
          this.showRoute(p.id, prev, path);
          this.walks.set(p.id, {
            points: [
              new THREE.Vector3(MAP[prev].x, FLOOR_Y, MAP[prev].z),
              ...path.slice(0, -1).map((id) => new THREE.Vector3(MAP[id].x, FLOOR_Y, MAP[id].z)),
              destination,
            ],
            startedAt: performance.now(),
          });
        } else {
          hero.position.copy(destination);
        }
      }
      const recovering = p.recoveryTurns !== undefined;
      hero.setRecovering(recovering);
      hero.setPath(p.jobPath);
      this.labels.setPlayer(`hero:${p.id}`, p.id === viewerId, i === game.turn && !recovering, recovering);
      this.labels.setText(`hero:${p.id}`, p.recoveryTurns === undefined ? p.name :
        `${p.name} · ${recoveryText(p.recoveryTurns)}`);
      hero.userData.target = destination;
      this.prevPos.set(p.id, p.pos);
    }
    for (const [id, hero] of this.heroes) {
      if (!game.players.some((p) => p.id === id)) {
        this.labels.remove(`hero:${id}`);
        this.scene.remove(hero);
        hero.dispose();
        this.heroes.delete(id);
        this.walks.delete(id);
        this.prevPos.delete(id);
      }
    }
  }
  reduce(value: boolean) {
    this.reduced = value;
  }
  playClash(exchange: CombatExchange) {
    this.clash = { exchange, startedAt: performance.now() };
  }
  tileAnchor(id: number) {
    const tile = MAP[id];
    const bounds = this.host.getBoundingClientRect();
    const point = new THREE.Vector3(tile.x, 2.4, tile.z).project(this.camera);
    return {
      x: bounds.left + (point.x + 1) * bounds.width / 2,
      y: bounds.top + (1 - point.y) * bounds.height / 2,
    };
  }
  reset() {
    this.camera.position.set(27, 45, 36);
    this.controls.target.set(0, 0.55, 0);
    this.controls.update();
    this.resize();
  }
  private resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    const baseZoom=Math.min(1,Math.max(0.34,w/h));
    this.camera.zoom=baseZoom;
    const panel=document.getElementById("actions")!.getBoundingClientRect();
    const bounds = this.host.getBoundingClientRect();
    const header = document.getElementById("header")!.getBoundingClientRect();
    const roster = document.getElementById("roster")!;
    const rosterBounds = roster.getBoundingClientRect();
    let top = Math.max(12,header.bottom - bounds.top + 12);
    if (roster.offsetHeight && rosterBounds.left < bounds.right && rosterBounds.right > bounds.left && !document.body.classList.contains("map-expanded")) top = Math.max(top,rosterBounds.bottom-bounds.top+12);
    const overlaps = panel.left < bounds.right && panel.right > bounds.left;
    const bottom = overlaps ? Math.min(h-12,panel.top-bounds.top-12) : h-12;
    if (this.game && panel.height > 0) fitBoardCamera(this.camera,w,h,top,Math.max(top+90,bottom));
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  private animateClash(now: number) {
    if (!this.clash) return;
    const progress = (now - this.clash.startedAt) / 340;
    if (progress >= 1 || this.reduced) {
      this.clash = undefined;
      return;
    }
    const { attacker, defender, node } = this.clash.exchange;
    const tile = MAP[node];
    const left = attacker.id ? this.heroes.get(attacker.id) : undefined;
    const right = defender.id ? this.heroes.get(defender.id) : undefined;
    const thrust = Math.sin(Math.PI * Math.sqrt(progress));
    const pull = (hero: THREE.Group | undefined, choice: typeof attacker.choice, foe?: THREE.Group) => {
      if (!hero || !choice || choice === "guard" ||
          Math.hypot(hero.position.x - tile.x, hero.position.z - tile.z) > 1.25)
        return;
      const dx = (foe?.position.x ?? tile.x + 0.85) - hero.position.x;
      const dz = (foe?.position.z ?? tile.z) - hero.position.z;
      const scale = thrust * 0.5 / Math.max(0.7, Math.hypot(dx, dz));
      return new THREE.Vector3(dx * scale, 0, dz * scale);
    };
    const leftOffset = pull(left, attacker.choice, right);
    const rightOffset = pull(right, defender.choice, left);
    if (left && leftOffset) left.position.add(leftOffset);
    if (right && rightOffset) right.position.add(rightOffset);
    return () => {
      if (left && leftOffset) left.position.sub(leftOffset);
      if (right && rightOffset) right.position.sub(rightOffset);
    };
  }
  private frame() {
    this.time += 0.016;
    this.controls.update();
    if (performance.now() >= this.routeUntil) this.clearRoute();
    this.beacons.forEach(({ ring }) => {
      if (ring.visible)
        ring.scale.setScalar(
          this.reduced ? 1 : 1 + Math.sin(this.time * 4) * 0.08,
        );
    });
    const now = performance.now();
    for (const [id, hero] of this.heroes) {
      const walk = this.walks.get(id);
      const elapsed = walk ? (now - walk.startedAt) / STEP_MS : 0;
      const segment = Math.floor(elapsed);
      const walking = !!walk && !this.reduced && segment < walk.points.length - 1;
      hero.animate(now, walking, this.game?.players[this.game.turn]?.id === id, this.reduced);
      if (walking && walk) {
        const from = walk.points[segment];
        const to = walk.points[segment + 1];
        const progress = elapsed - segment;
        hero.position.lerpVectors(from, to, progress);
        hero.position.y += Math.sin(Math.PI * progress) * 0.18;
        hero.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      } else {
        if (walk) {
          this.walks.delete(id);
          if (this.routeOwner === id) this.routeUntil = now + 3500;
        }
        if (hero.userData.target) hero.position.lerp(hero.userData.target, this.reduced ? 1 : 0.24);
      }
    }
    if (this.bossMarker.visible) this.bossMarker.animate(this.time, this.reduced);
    if (this.cityBossMarker.visible) this.cityBossMarker.animate(this.time, this.reduced);
    this.landscape?.animate(now/1000,this.reduced);
    this.animateRegions?.(now/1000,this.reduced);
    for(const details of this.townDetails.values())details.animate(now/1000,this.reduced);
    const restore = this.animateClash(performance.now());
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.camera);
    restore?.();
  }
}
