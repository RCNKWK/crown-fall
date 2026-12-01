import * as THREE from "three";
import { MAP, type MapNode } from "../../shared/map.ts";
import {isInnerRoad} from "../../shared/regions.ts";

const palettes = [
  { grass: "#437b61", cliff: "#425744", tree: "#245c50", sand: "#a7a675", accent: "#679a7c" },
  { grass: "#a8a663", cliff: "#806044", tree: "#727c46", sand: "#dec388", accent: "#c6b76e" },
  { grass: "#747190", cliff: "#53576b", tree: "#4d476f", sand: "#a49a9a", accent: "#9390b6" },
  { grass: "#5e8e94", cliff: "#455b63", tree: "#386e78", sand: "#a8bbb0", accent: "#83afac" },
];
const coast = [
  [1.1, 9.5], [1.9, 12.5], [4.4, 13.5], [8, 14.25],
  [11.7, 13.1], [14.9, 11.4], [16.6, 8.05], [17, 5.8],
  [15.7, 2.5], [12.8, 1.21], [9.6, 1.8], [7, 1.25],
  [4.4, 1.95], [2.55, 3.35], [1.3, 6.6],
];
const signs = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const landmarks = [[9.9, -5.65], [17.8, 5.8], [-9.1, 6.1], [-8.7, -8.2]];
const edges = MAP.flatMap((node) =>
  node.links.filter((id) => id > node.id).map((id) => [node, MAP[id]]),
);
const materials = new Map<string, THREE.MeshStandardMaterial>();
export function boardPart(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
) {
  let material = materials.get(color);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true });
    materials.set(color, material);
  }
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

function outline(district: number, scale: number) {
  const [sx, sz] = signs[district];
  const shape = new THREE.Shape();
  coast.forEach(([x, z], i) => {
    const drift = Math.sin(i * 2.1 + district * 1.8) * 0.27;
    const px = sx * (8 + (x - 8) * scale + drift);
    const py = -sz * (7 + (z - 7) * scale - drift);
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  });
  shape.closePath();
  return shape;
}

function surface(
  parent: THREE.Object3D,
  shape: THREE.Shape,
  top: string,
  side: string,
  y: number,
  depth: number,
) {
  const material = (color: string) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.92, flatShading: true });
  const layer = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
    [material(top), material(side)],
  );
  layer.rotation.x = -Math.PI / 2;
  layer.position.y = y;
  layer.receiveShadow = true;
  parent.add(layer);
}

function awayFromBoard(x: number, z: number, clearance: number) {
  if (MAP.some((tile) => Math.hypot(tile.x - x, tile.z - z) < clearance + 0.45)) return false;
  return edges.every(([a, b]) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - a.x - t * dx, z - a.z - t * dz) > clearance;
  });
}

function scatter(parent: THREE.Object3D, district: number) {
  const [sx, sz] = signs[district];
  const palette = palettes[district];
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 76; i++) {
    const x = sx * (3.25 + ((i * 0.618 + district * 0.087) % 1) * 10);
    const z = sz * (3.55 + ((i * 0.381 + district * 0.177) % 1) * 6.3);
    const [landmarkX, landmarkZ] = landmarks[district];
    if (!awayFromBoard(x, z, 1.05) ||
        Math.hypot(x - landmarkX, z - landmarkZ) < 1.5 ||
        trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 0.78)) continue;
    trees.push([x, z, 0.6 + (i % 5) * 0.12]);
  }
  const root = new THREE.Object3D();
  const canopy = new THREE.InstancedMesh(
    district === 1 ? new THREE.IcosahedronGeometry(0.55, 0) : new THREE.ConeGeometry(0.48, 1.12, 6),
    new THREE.MeshStandardMaterial({ color: palette.tree, roughness: 1, flatShading: true }),
    trees.length * 2,
  );
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.095, 0.66, 5),
    new THREE.MeshStandardMaterial({ color: "#594533" }),
    trees.length,
  );
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  for (const [i, [x, z, size]] of trees.entries()) {
    root.position.set(x, 0.88 + 0.31 * size, z);
    root.scale.setScalar(size);
    root.rotation.y = i * 0.91;
    root.updateMatrix();
    trunks.setMatrixAt(i, root.matrix);
    for (let tier = 0; tier < 2; tier++) {
      root.position.y = 0.88 + size * (0.7 + tier * 0.38);
      if (district === 1) root.position.x = x + tier * 0.36;
      root.scale.setScalar(size * (1 - tier * 0.25));
      root.updateMatrix();
      canopy.setMatrixAt(i * 2 + tier, root.matrix);
      canopy.setColorAt(i * 2 + tier, new THREE.Color(i % 5 === 0 ? "#b5d1aa" : "#ffffff"));
    }
  }
  parent.add(trunks, canopy);
  for (const [lx, lz, size] of [[8.3, 7.5, 1.5], [10.1, 5.3, 1.25], [6.7, 8.1, 0.9]]) {
    if (!awayFromBoard(lx * sx, lz * sz, size)) continue;
    const peak = boardPart(parent, new THREE.DodecahedronGeometry(size, 0), palette.accent, lx * sx, 1.0, lz * sz);
    peak.scale.y = district === 2 ? 0.42 : 0.85;
    peak.rotation.y = lx;
  }
}

function buildLandmarks(parent: THREE.Object3D) {
  const place = (district: number, height: number) => {
    const group = new THREE.Group();
    const [x, z] = landmarks[district];
    group.position.set(x, height, z);
    parent.add(group);
    return group;
  };
  const peaks = place(0, 0.85);
  for (const [x, z, height] of [[-0.8, 0.15, 1.65], [0, 0.15, 2.55], [0.82, -0.37, 1.88]]) {
    boardPart(peaks, new THREE.ConeGeometry(height * 0.5, height, 6),
      "#527367", x, height / 2, z).rotation.y = x * 2;
    boardPart(peaks, new THREE.ConeGeometry(height * 0.18, height * 0.36, 6),
      "#afc8b7", x, height * 0.83, z).rotation.y = x * 2;
  }
  const boat = place(1, -0.46);
  boat.rotation.y = 0.42;
  const hull = boardPart(boat, new THREE.CylinderGeometry(0.61, 0.32, 0.36, 8),
    "#7c4c36");
  hull.scale.set(0.72, 1, 1.64);
  boardPart(boat, new THREE.BoxGeometry(0.12, 1.63, 0.12), "#6a4e3a", 0, 0.82);
  const sail = new THREE.Shape();
  sail.moveTo(0.06, 1.55);
  sail.quadraticCurveTo(0.46, 1.13, 0.69, 0.62);
  sail.quadraticCurveTo(0.36, 0.66, 0.06, 0.46);
  sail.closePath();
  boardPart(boat, new THREE.ExtrudeGeometry(sail, { depth: 0.027, bevelEnabled: false }),
    "#ffe1ad").rotation.y = Math.PI / 2;
  const ruins = place(2, 0.85);
  ruins.rotation.y = -0.3;
  boardPart(ruins, new THREE.BoxGeometry(2.1, 0.23, 1.38), "#8f8795", 0, 0.085);
  for (const x of [-0.69, 0.61]) {
    const height = x < 0 ? 1.38 : 1.11;
    boardPart(ruins, new THREE.CylinderGeometry(0.17, 0.215, height, 6),
      "#b8a9ad", x, height / 2 + 0.2, -0.25);
    boardPart(ruins, new THREE.BoxGeometry(0.43, 0.16, 0.43),
      "#ccc0b7", x, height + 0.21, -0.25);
  }
  boardPart(ruins, new THREE.BoxGeometry(1.7, 0.19, 0.36), "#a199a3", -0.07, 1.55, -0.25)
    .rotation.z = -0.17;
  const crystals = place(3, 0.85);
  boardPart(crystals, new THREE.DodecahedronGeometry(0.77, 0), "#527985", 0, 0.26);
  for (const [x, z, scale] of [[0, 0, 1.6], [0.36, 0.03, 0.91], [-0.29, -0.14, 1.04]]) {
    const crystal = boardPart(crystals, new THREE.OctahedronGeometry(0.44),
      x > 0 ? "#97efe4" : "#a8d8ff", x, scale * 0.47, z);
    crystal.scale.set(0.73, scale * 1.16, 0.73);
    crystal.rotation.z = x * -1.05;
  }
  return boat;
}

export function buildLandscape(parent: THREE.Object3D) {
  const ocean = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 world;
      void main() {
        float ripple = sin(world.x * 1.65 + world.y * 0.67 + time * 0.6)
          + sin(world.y * 1.42 - world.x * 0.39 - time * 0.8);
        float glitter = smoothstep(1.66, 1.97, ripple);
        float fade = 1.0 - smoothstep(10.0, 61.0, length(world));
        vec3 water = mix(vec3(0.007,0.024,0.044), vec3(0.013,0.105,0.135), fade);
        water += vec3(0.016,0.049,0.056) * glitter * fade;
        gl_FragColor = vec4(water, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), ocean);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.7;
  parent.add(water);
  for (const [i, palette] of palettes.entries()) {
    surface(parent, outline(i, 1.117), "#3e9b91", "#287b7b", -0.81, 0.15);
    surface(parent, outline(i, 1.06), palette.sand, palette.cliff, -1.3, 1.17);
    surface(parent, outline(i, 1), palette.grass, palette.cliff, -0.88, 1.73);
    scatter(parent, i);
  }
  const boat=buildLandmarks(parent);

  // A small compass monument at the junction of the four inner bridges.
  boardPart(parent, new THREE.CylinderGeometry(1.09, 1.28, 1.25, 9), "#6b837b", 0, -0.34);
  boardPart(parent, new THREE.CylinderGeometry(0.72, 0.89, 0.33, 8), "#bbc2a5", 0, 0.4);
  const compass = boardPart(parent, new THREE.OctahedronGeometry(0.58), "#dca35a", 0, 1.17);
  compass.scale.y = 1.37;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    boardPart(parent, new THREE.ConeGeometry(0.13, 0.43, 4), "#ecd898",
      Math.cos(a) * 0.59, 0.82, Math.sin(a) * 0.59);
  }
  return {animate(time:number,reduced:boolean){
    const clock=reduced?0:time;
    ocean.uniforms.time.value=clock;
    boat.position.set(17.8+Math.sin(clock*0.16)*0.8,-0.46+Math.sin(clock*1.3)*0.06,5.8+Math.sin(clock*0.2)*1.8);
    boat.rotation.z=Math.sin(clock*0.9)*0.025;
  }};
}

export function buildRoad(parent: THREE.Object3D, from: MapNode, to: MapNode) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  const group = new THREE.Group();
  group.position.set((from.x + to.x) / 2, 0.86, (from.z + to.z) / 2);
  group.rotation.y = Math.atan2(dx, dz);
  parent.add(group);
  if(isInnerRoad(from.id,to.id)){
    for(const x of [-0.65,0.65]){
      boardPart(group,new THREE.BoxGeometry(0.2,0.8,0.25),"#4b435c",x,0.4);
      boardPart(group,new THREE.OctahedronGeometry(0.17),"#ee956b",x,0.97);
    }
  }
  if (from.district === to.district) {
    boardPart(group, new THREE.BoxGeometry(0.44, 0.08, length), "#7f775f", 0, 0.015);
    boardPart(group, new THREE.BoxGeometry(0.32, 0.045, length), "#cbbb91", 0, 0.068);
    return;
  }
  boardPart(group, new THREE.BoxGeometry(0.9, 0.14, length), "#514139", 0, 0.002);
  const count = Math.ceil(length / 0.46);
  const interval = length / count;
  const planks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.83, 0.062, interval * 0.89),
    new THREE.MeshStandardMaterial({ color: "#c29663", roughness: 0.92 }),
    count,
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++)
    planks.setMatrixAt(i, matrix.makeTranslation(0, 0.092, (i + 0.5) * interval - length / 2));
  planks.receiveShadow = true;
  group.add(planks);
  for (const x of [-0.46, 0.46]) {
    boardPart(group, new THREE.BoxGeometry(0.07, 0.07, length - 0.9), "#a46e48", x, 0.28);
    for (const z of [-length / 2 + 0.54, 0, length / 2 - 0.54]) {
      boardPart(group, new THREE.BoxGeometry(0.13, 0.5, 0.14), "#674939", x, 0.13, z);
      boardPart(group, new THREE.BoxGeometry(0.15, 0.055, 0.16), "#e6b974", x, 0.4, z);
    }
  }
}
