import * as THREE from "three";
import { boardPart } from "./board-world.ts";

type Point = [x: number, y: number, z: number];

const dragonScale = "#b13228";
const dragonShade = "#702a33";
const dragonHighlight = "#d55b36";
const dragonGold = "#f1b75a";
const dragonIvory = "#ffdc96";
const basalt = "#3d3047";
const basaltLight = "#65516d";
const basaltDark = "#2b2337";

function facet(parent: THREE.Object3D, color: string, point: Point, size: Point) {
  const part = boardPart(parent, new THREE.DodecahedronGeometry(1), color, ...point);
  part.scale.set(...size);
  return part;
}

function taperedSegment(
  parent: THREE.Object3D, color: string, start: Point, end: Point, base: number, tip: number,
) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const midpoint = from.clone().lerp(to, 0.5);
  const part = boardPart(parent, new THREE.CylinderGeometry(tip, base, from.distanceTo(to), 7), color,
    midpoint.x, midpoint.y, midpoint.z);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return part;
}

function glow(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, point: Point) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(...point);
  parent.add(part);
  return part;
}

function crack(parent: THREE.Object3D, material: THREE.MeshStandardMaterial, points: Point[]) {
  const curve = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < points.length; i++) {
    curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
  }
  glow(parent, new THREE.TubeGeometry(curve, 12, 0.016, 5, false), material, [0, 0, 0]);
}

export class BossFigure extends THREE.Group {
  private readonly body = new THREE.Group();
  private readonly wings: THREE.Group[] = [];
  private readonly ember: THREE.MeshStandardMaterial;
  private readonly aura: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly wingCloth: THREE.MeshStandardMaterial[] = [];
  private core?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  constructor(kind: "dragon" | "golem") {
    super();
    const dragon = kind === "dragon";
    const accent = dragon ? "#ffbd62" : "#fa7751";
    const plinth = boardPart(this, new THREE.CylinderGeometry(0.64, 0.71, 0.13, 12),
      dragon ? "#592932" : "#34283e", 0, 0.065);
    const lip = boardPart(this, new THREE.CylinderGeometry(0.65, 0.67, 0.036, 12),
      dragon ? "#a76d3e" : "#796077", 0, 0.107);
    if (dragon) {
      plinth.scale.z = 1.22;
      lip.scale.z = 1.22;
    }
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.71, 0.75, 60),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.position.y = 0.013;
    if (dragon) this.aura.scale.y = 1.22;
    this.add(this.aura, this.body);

    this.ember = new THREE.MeshStandardMaterial({
      color: dragon ? "#ffe9a3" : "#ffb270",
      emissive: dragon ? "#ff9b38" : "#ff542d",
      emissiveIntensity: 1.2,
      flatShading: true,
      roughness: 0.55,
    });
    if (dragon) this.buildDragon();
    else this.buildGolem();
  }

  private buildDragon() {
    const body = this.body;
    facet(body, dragonShade, [0, 0.83, -0.22], [0.48, 0.46, 0.77]).rotation.x = 0.13;
    facet(body, dragonScale, [0, 1.03, 0.14], [0.45, 0.52, 0.56]).rotation.x = -0.3;
    facet(body, dragonScale, [0, 1.38, 0.48], [0.28, 0.5, 0.41]).rotation.x = 0.62;
    facet(body, dragonHighlight, [0, 1.64, 0.74], [0.33, 0.29, 0.38]).rotation.x = -0.2;
    facet(body, dragonShade, [0, 1.5, 0.99], [0.27, 0.11, 0.34]);
    facet(body, dragonScale, [0, 1.62, 1.01], [0.28, 0.16, 0.34]);
    facet(body, dragonHighlight, [0, 1.66, 1.19], [0.23, 0.12, 0.16]);

    for (const [index, width] of [0.30, 0.27, 0.23, 0.18].entries()) {
      const plate = facet(body, index % 2 ? "#d08a47" : dragonGold,
        [0, 0.68 + index * 0.168, 0.53 + index * 0.108], [width, 0.105, 0.094]);
      plate.rotation.x = 0.48;
    }
    for (const side of [-1, 1]) {
      this.dragonLegs(side);
      facet(body, dragonShade, [side * 0.246, 1.731, 0.925], [0.115, 0.077, 0.18]).rotation.y = side * 0.31;
      glow(body, new THREE.SphereGeometry(0.056, 8, 6), this.ember, [side * 0.272, 1.701, 1.022])
        .scale.set(0.72, 0.73, 1.23);
      facet(body, dragonShade, [side * 0.107, 1.71, 1.315], [0.04, 0.029, 0.022]);
      const hornBase: Point = [side * 0.22, 1.83, 0.68];
      const hornBend: Point = [side * 0.36, 2.07, 0.49];
      taperedSegment(body, dragonGold, hornBase, hornBend, 0.095, 0.056);
      taperedSegment(body, dragonIvory, hornBend, [side * 0.405, 2.28, 0.38], 0.061, 0);
      taperedSegment(body, dragonIvory, [side * 0.176, 1.55, 1.15], [side * 0.175, 1.475, 1.14], 0.032, 0);
    }
    // The brow crest and twin horns share a gold crown silhouette.
    const crest = facet(body, dragonGold, [0, 1.866, 0.91], [0.19, 0.081, 0.151]);
    crest.rotation.x = 0.45;
    taperedSegment(body, dragonIvory, [0, 1.9, 0.88], [0, 2.104, 0.76], 0.092, 0);

    const tail: Point[] = [
      [0, 0.84, -0.59], [0.05, 0.57, -0.99], [0.32, 0.38, -1.32],
      [0.68, 0.31, -1.38], [0.97, 0.37, -1.19], [1.10, 0.55, -0.92], [1.08, 0.73, -0.67],
    ];
    const tailRadii = [0.23, 0.18, 0.14, 0.105, 0.079, 0.054, 0.035];
    for (let i = 1; i < tail.length; i++) {
      taperedSegment(body, dragonScale, tail[i - 1], tail[i], tailRadii[i - 1], tailRadii[i]);
      boardPart(body, new THREE.SphereGeometry(tailRadii[i], 7, 5), dragonScale, ...tail[i]);
    }
    const barb = facet(body, dragonGold, [1.07, 0.79, -0.58], [0.089, 0.213, 0.06]);
    barb.rotation.x = 0.62;
    for (const [y, z, height] of [[1.43, -0.22, 0.19], [1.32, -0.58, 0.19], [1.08, -0.82, 0.17]]) {
      taperedSegment(body, dragonGold, [0, y, z], [0, y + height, z - 0.12], 0.09, 0);
    }

    this.wingCloth.push(...["#d97055", "#9c354b", "#ba4b50"].map(color =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true, side: THREE.DoubleSide })));
    for (const side of [-1, 1]) this.dragonWing(side);
  }

  private dragonLegs(side: number) {
    const body = this.body;
    facet(body, dragonHighlight, [side * 0.35, 0.91, 0.46], [0.22, 0.32, 0.23]);
    facet(body, dragonScale, [side * 0.4, 0.578, 0.46], [0.136, 0.27, 0.14]).rotation.x = -0.18;
    facet(body, dragonShade, [side * 0.39, 0.28, 0.54], [0.145, 0.21, 0.15]);
    facet(body, dragonScale, [side * 0.38, 0.77, -0.45], [0.27, 0.34, 0.29]).rotation.x = -0.41;
    facet(body, dragonShade, [side * 0.43, 0.39, -0.55], [0.16, 0.201, 0.17]).rotation.x = 0.49;
    for (const z of [0.65, -0.45]) {
      facet(body, dragonScale, [side * 0.40, 0.2, z], [0.18, 0.099, 0.2]);
      for (const offset of [-0.08, 0.08]) {
        taperedSegment(body, dragonIvory, [side * 0.4 + offset, 0.2, z + 0.115],
          [side * 0.4 + offset, 0.146, z + 0.253], 0.042, 0);
      }
    }
  }

  private dragonWing(side: number) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.35, 1.27, 0.12);
    wing.rotation.x = -0.31;
    this.body.add(wing);
    this.wings.push(wing);
    const elbow: Point = [side * 0.48, 0.50, -0.12];
    const wrist: Point = [side * 0.89, 0.98, 0.045];
    const edge: Point[] = [
      [0, 0, 0], [side * 0.27, 0.04, -0.49], [side * 0.58, 0.06, -0.97],
      [side * 0.68, 0.26, -0.76], [side * 0.99, 0.28, -1.03], [side * 1.09, 0.46, -0.74],
      [side * 1.41, 0.48, -0.94], [side * 1.34, 0.64, -0.62], [side * 1.55, 0.79, -0.42],
    ];

    for (let i = 0; i < edge.length - 1; i++) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute([...wrist, ...edge[i], ...edge[i + 1]], 3));
      geometry.computeVertexNormals();
      const cloth = new THREE.Mesh(geometry, this.wingCloth[i === 0 ? 0 : 1 + (i % 2)]);
      cloth.castShadow = true;
      cloth.receiveShadow = true;
      wing.add(cloth);
    }
    taperedSegment(wing, dragonScale, edge[0], elbow, 0.143, 0.091);
    taperedSegment(wing, dragonHighlight, elbow, wrist, 0.092, 0.067);
    for (const index of [2, 4, 6, 8]) {
      taperedSegment(wing, dragonHighlight, wrist, edge[index], 0.048, 0.007);
    }
    taperedSegment(wing, dragonGold, wrist, [side * 0.96, 1.12, 0.188], 0.049, 0);
  }

  private buildGolem() {
    const body = this.body;
    facet(body, basaltDark, [0, 0.885, 0], [0.57, 0.435, 0.37]).rotation.y = 0.18;
    facet(body, basalt, [0, 1.36, -0.10], [0.70, 0.56, 0.48]).rotation.x = 0.16;
    facet(body, basaltDark, [0, 1.735, -0.06], [0.35, 0.205, 0.32]);
    facet(body, basalt, [0, 1.99, 0.026], [0.33, 0.31, 0.35]).rotation.x = 0.21;
    facet(body, basaltDark, [0, 1.825, 0.216], [0.25, 0.147, 0.175]);
    facet(body, basaltLight, [-0.085, 2.186, 0.018], [0.239, 0.21, 0.252]).rotation.z = 0.33;
    facet(body, basaltDark, [0.34, 1.765, -0.37], [0.29, 0.46, 0.25]).rotation.z = -0.35;

    for (const side of [-1, 1]) {
      facet(body, basalt, [side * 0.30, 0.73, 0.05], [0.274, 0.30, 0.274]).rotation.z = side * 0.2;
      facet(body, basaltLight, [side * 0.35, 0.428, 0.125], [0.25, 0.31, 0.245]).rotation.z = side * 0.17;
      facet(body, basaltDark, [side * 0.385, 0.228, 0.27], [0.257, 0.115, 0.319]).rotation.y = side * 0.25;
      const shoulderHeight = side === 1 ? 1.55 : 1.63;
      facet(body, basaltLight, [side * 0.677, shoulderHeight, -0.02], [0.452, 0.39, 0.406])
        .rotation.z = side * 0.38;
      facet(body, basalt, [side * 0.93, 1.315, 0.031], [0.272, 0.335, 0.29]).rotation.x = -0.19;
      facet(body, basaltLight, [side * 0.992, 1.035, 0.164], [0.28, 0.35, 0.30]).rotation.x = -0.38;
      facet(body, basaltDark, [side * 0.996, 0.774, 0.31], [0.287, 0.275, 0.309]).rotation.y = side * 0.32;
      facet(body, basaltLight, [side * 0.315, 1.46, 0.25], [0.286, 0.323, 0.221]).rotation.z = -side * 0.26;
      facet(body, basalt, [side * 0.171, 2.053, 0.285], [0.162, 0.096, 0.102]).rotation.z = side * 0.23;
      const eye = glow(body, new THREE.BoxGeometry(0.126, 0.041, 0.028), this.ember, [side * 0.155, 1.983, 0.331]);
      eye.rotation.z = side * 0.21;
      crack(body, this.ember, [
        [side * 0.189, 1.38, 0.474], [side * 0.29, 1.489, 0.473], [side * 0.394, 1.455, 0.472],
        [side * 0.478, 1.562, 0.432],
      ]);
      crack(body, this.ember, [
        [side * 0.92, 1.178, 0.38], [side * 1.01, 1.067, 0.448], [side * 0.941, 0.993, 0.45],
        [side * 1.02, 0.896, 0.418],
      ]);
    }

    const socket = boardPart(body, new THREE.CylinderGeometry(0.242, 0.213, 0.108, 6),
      basaltDark, 0, 1.397, 0.437);
    socket.rotation.x = Math.PI / 2;
    this.core = glow(body, new THREE.OctahedronGeometry(0.188), this.ember, [0, 1.397, 0.51]);
    this.core.scale.set(1, 1.15, 0.50);
    this.core.rotation.z = 0.11;
    crack(body, this.ember, [[-0.07, 1.2, 0.408], [0.035, 1.106, 0.394], [-0.023, 1.0, 0.355]]);
  }

  animate(timeSeconds: number, reduced: boolean): void {
    const breathing = reduced ? 0 : Math.sin(timeSeconds * 2.1);
    const flicker = reduced ? 0 : Math.sin(timeSeconds * 3.4);
    this.body.scale.y = 1 + breathing * 0.012;
    this.wings.forEach((wing, index) => {
      const direction = index === 0 ? -1 : 1;
      wing.rotation.z = reduced ? 0 : direction * breathing * 0.09;
    });
    if (this.core) this.core.rotation.z = 0.11 + breathing * 0.09;
    this.ember.emissiveIntensity = 1.2 + flicker * 0.45;
    this.aura.material.opacity = 0.8 + flicker * 0.12;
  }

  dispose(): void {
    this.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.dispose();
    });
    this.ember.dispose();
    this.aura.material.dispose();
    this.wingCloth.forEach(material => material.dispose());
  }
}
