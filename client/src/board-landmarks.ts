import * as THREE from "three";
import { type MapNode } from "../../shared/map.ts";
import { boardPart } from "./board-world.ts";
import {TownDetails} from "./board-town-details.ts";

const districtCenters = [[8, -7], [8, 7], [-8, 7], [-8, -7]];
const slate = "#4b626b";
const limestone = "#eadbb5";
const timber = "#845638";
const gold = "#d7a057";

type Model = (root: THREE.Group) => void;
const box = (g: THREE.Object3D, w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) =>
  boardPart(g, new THREE.BoxGeometry(w, h, d), color, x, y, z);
const drum = (g: THREE.Object3D, top: number, bottom: number, height: number, color: string, x = 0, y = 0, z = 0) =>
  boardPart(g, new THREE.CylinderGeometry(top, bottom, height, 10), color, x, y, z);
const dome = (g: THREE.Object3D, radius: number, color: string, x = 0, y = 0, z = 0) =>
  boardPart(g, new THREE.SphereGeometry(radius, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z);
const roof = (g: THREE.Object3D, radius: number, height: number, color: string, x = 0, y = 0, z = 0) => {
  const part = boardPart(g, new THREE.ConeGeometry(radius, height, 4), color, x, y, z);
  part.rotation.y = Math.PI / 4;
  return part;
};
const gem = (g: THREE.Object3D, size: number, color: string, x = 0, y = 0, z = 0) =>
  boardPart(g, new THREE.OctahedronGeometry(size), color, x, y, z);

const towns: Record<number, Model> = {
  1(g) {
    box(g, 1.45, 0.68, 0.96, "#b37950", 0, 0.36);
    roof(g, 0.98, 1.02, "#225e48", 0, 1.08);
    for (const x of [-0.49, 0.49]) {
      box(g, 0.11, 0.64, 0.07, "#59402d", x, 0.36, 0.5);
      box(g, 0.16, 0.17, 0.06, "#ffce82", x * 0.71, 0.49, 0.5);
    }
    box(g, 0.25, 0.42, 0.07, timber, 0, 0.24, 0.52);
    for (const [x, height] of [[-0.84, 1.8], [0.86, 1.39]]) {
      drum(g, 0.065, 0.09, 0.65, timber, x, 0.32, -0.35);
      boardPart(g, new THREE.ConeGeometry(0.38, height, 7), "#4d8c52", x, height * 0.61, -0.35);
    }
  },
  5(g) {
    const x = -0.22;
    drum(g, 0.31, 0.46, 1.29, limestone, x, 0.68);
    drum(g, 0.358, 0.386, 0.27, "#b76a53", x, 0.81);
    drum(g, 0.41, 0.35, 0.1, slate, x, 1.39);
    drum(g, 0.23, 0.23, 0.29, "#faca78", x, 1.57);
    boardPart(g, new THREE.ConeGeometry(0.4, 0.38, 9), "#984e45", x, 1.89);
    box(g, 0.9, 0.13, 0.82, timber, 0.51, 0.18, 0.18);
    for (const offset of [0.16, 0.84])
      box(g, 0.1, 0.43, 0.1, "#d5a774", offset, 0.29, 0.49);
    box(g, 0.44, 0.45, 0.49, "#6b9b92", 0.61, 0.45, 0.01);
    roof(g, 0.45, 0.32, "#365e6b", 0.61, 0.78, 0.01);
  },
  9(g) {
    drum(g, 0.61, 0.7, 0.19, "#b3a8c9", 0, 0.13);
    drum(g, 0.47, 0.52, 0.63, "#e4d9de", 0, 0.54);
    dome(g, 0.55, "#6e70ad", 0, 0.88);
    const crescent = new THREE.Shape();
    crescent.moveTo(0.13, 0.33);
    crescent.quadraticCurveTo(-0.35, 0.24, -0.31, -0.11);
    crescent.quadraticCurveTo(-0.23, -0.4, 0.19, -0.26);
    crescent.quadraticCurveTo(-0.13, -0.18, -0.06, 0.01);
    crescent.quadraticCurveTo(-0.01, 0.22, 0.13, 0.33);
    boardPart(g, new THREE.ExtrudeGeometry(crescent, { depth: 0.065, bevelEnabled: false }),
      "#fbefc0", 0, 1.62, 0.08);
    box(g, 0.21, 0.37, 0.07, "#514569", 0, 0.39, 0.51);
  },
  13(g) {
    box(g, 1.32, 0.73, 1.04, "#c58a51", 0, 0.47);
    drum(g, 0.59, 0.61, 0.24, "#e9b878", 0, 0.93);
    dome(g, 0.57, "#f2bd58", 0, 1.03);
    gem(g, 0.11, "#fff1a5", 0, 1.67);
    for (const x of [-0.48, 0.48]) {
      drum(g, 0.055, 0.07, 0.68, timber, x, 0.38, 0.81);
      roof(g, 0.33, 0.26, "#bc6246", x, 0.76, 0.76);
    }
    box(g, 0.5, 0.47, 0.08, "#774e37", 0, 0.34, 0.55);
  },
  17(g) {
    box(g, 1.38, 0.15, 0.98, "#6c7778", 0, 0.18);
    for (const x of [-0.47, 0.47]) {
      drum(g, 0.11, 0.15, 1.53, "#566270", x, 0.83);
      gem(g, 0.13, "#b3e2d7", x, 0.71, 0.27);
    }
    box(g, 1.3, 0.15, 0.4, "#67698c", 0, 1.56);
    roof(g, 0.82, 0.64, "#8483a9", 0, 1.89).scale.z = 0.72;
    drum(g, 0.1, 0.26, 0.26, gold, 0, 1.14);
    gem(g, 0.09, "#f8ce84", 0, 0.97);
    box(g, 0.7, 0.09, 0.3, "#ada8a6", 0, 0.06, 0.65);
  },
  21(g) {
    drum(g, 0.29, 0.43, 1.24, "#e1cdb2", -0.03, 0.68);
    roof(g, 0.52, 0.55, "#bc716e", -0.03, 1.48);
    const blades = new THREE.Group();
    blades.position.set(-0.03, 1.16, 0.42);
    g.add(blades);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = i * Math.PI / 2 + 0.38;
      blades.add(blade);
      box(blade, 0.052, 0.68, 0.045, timber, 0, 0.345);
      box(blade, 0.17, 0.38, 0.05, "#efb8ae", 0.08, 0.48);
    }
    gem(g, 0.09, gold, -0.03, 1.16, 0.52);
    for (const [x, z] of [[-0.71, 0.33], [0.63, 0.17], [0.48, -0.47]])
      boardPart(g, new THREE.IcosahedronGeometry(0.23, 0), "#e1a1b5", x, 0.19, z);
  },
  25(g) {
    box(g, 1.25, 0.77, 0.94, "#7b8790", 0, 0.47);
    roof(g, 0.89, 0.61, "#374962", 0, 1.08);
    box(g, 0.49, 0.48, 0.09, "#663b37", 0.02, 0.34, 0.5);
    box(g, 0.29, 0.32, 0.09, "#f3965a", 0.02, 0.26, 0.56);
    for (const [x, height] of [[-0.45, 0.91], [0.43, 1.13]]) {
      box(g, 0.23, height, 0.25, "#5c6470", x, 0.83 + height / 2, -0.28);
      box(g, 0.32, 0.1, 0.34, "#b7c1bd", x, 0.83 + height, -0.28);
    }
    box(g, 0.45, 0.1, 0.26, "#9da4a2", 0.62, 0.29, 0.55);
    box(g, 0.21, 0.22, 0.19, "#515c5d", 0.62, 0.16, 0.55);
  },
  29(g) {
    drum(g, 0.58, 0.67, 0.8, "#c6ced3", 0, 0.46);
    dome(g, 0.65, "#35486e", 0, 0.87);
    const scope = new THREE.Group();
    scope.position.set(0.12, 1.41, 0.16);
    scope.rotation.z = -0.86;
    g.add(scope);
    drum(scope, 0.14, 0.095, 0.79, gold);
    drum(scope, 0.175, 0.16, 0.11, "#90c4ce", 0, 0.39);
    gem(g, 0.16, "#e6d9a1", -0.62, 1.05, 0.24);
    box(g, 0.26, 0.44, 0.08, "#536581", 0, 0.33, 0.61);
  },
};

const amenities: Partial<Record<MapNode["kind"], Model>> = {
  shop(g) {
    box(g, 1.23, 0.16, 0.93, timber, 0, 0.11);
    roof(g, 0.89, 0.92, "#8964ae", 0, 0.88);
    for (const x of [-0.43, 0.43])
      drum(g, 0.043, 0.048, 0.55, timber, x, 0.39, 0.42);
    box(g, 1.06, 0.1, 0.35, "#b395cf", 0, 0.64, 0.46);
    gem(g, 0.115, "#f2cb85", 0, 1.42);
  },
  heal(g) {
    drum(g, 0.65, 0.72, 0.19, "#b6d3c2", 0, 0.11);
    drum(g, 0.48, 0.51, 0.15, "#54aab1", 0, 0.21);
    drum(g, 0.17, 0.21, 0.59, "#d7e1bf", 0, 0.42);
    drum(g, 0.43, 0.33, 0.13, "#71cdd0", 0, 0.76);
    gem(g, 0.32, "#8af3de", 0, 1.16).scale.y = 1.37;
  },
  treasure(g) {
    box(g, 0.79, 0.42, 0.64, "#8c593d", 0, 0.25);
    const lid = drum(g, 0.33, 0.33, 0.81, "#b1774f", 0, 0.48);
    lid.rotation.z = Math.PI / 2;
    for (const x of [-0.27, 0.27])
      drum(g, 0.346, 0.346, 0.08, gold, x, 0.48).rotation.z = Math.PI / 2;
    box(g, 0.17, 0.2, 0.045, "#f2d186", 0, 0.46, 0.34);
    gem(g, 0.08, "#e9c75d", 0.55, 0.12, 0.19);
  },
  event(g) {
    drum(g, 0.52, 0.64, 0.18, "#687891", 0, 0.12);
    for (const x of [-0.33, 0.33])
      box(g, 0.21, 1.09, 0.23, "#9691b1", x, 0.65)
        .rotation.z = x * -0.56;
    gem(g, 0.29, "#dac1ff", 0, 0.83).scale.y = 1.51;
    gem(g, 0.12, "#ece0ff", 0, 1.41);
  },
};

export function buildTileLandmark(parent: THREE.Object3D, tile: MapNode) {
  const model = towns[tile.id] ?? amenities[tile.kind];
  if (!model) return;
  const [cx, cz] = districtCenters[tile.district];
  const towardCenter = new THREE.Vector2(cx - tile.x, cz - tile.z).normalize();
  const distance = tile.kind === "town" ? 1.38 : 1.04;
  const root = new THREE.Group();
  root.position.set(tile.x + towardCenter.x * distance, 0.85, tile.z + towardCenter.y * distance);
  root.rotation.y = Math.atan2(-towardCenter.x, -towardCenter.y);
  parent.add(root);
  model(root);
  if (tile.kind !== "town") {
    root.scale.setScalar(0.88);
    return { root };
  }

  drum(root, 0.036, 0.053, 0.94, "#58493d", 0.62, 0.49, 0.56);
  const flag = box(root, 0.55, 0.31, 0.045, "#fff1ca", 0.86, 0.78, 0.56);
  flag.material = flag.material.clone();
  return { root, flag, details:new TownDetails(root) };
}
