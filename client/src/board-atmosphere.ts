import * as THREE from "three";
import { boardPart } from "./board-world.ts";
export function buildRegionDetails(parent: THREE.Object3D) {
  const group = (name: string, x: number, z: number) => {
    const root = new THREE.Group();
    root.name = name;
    root.position.set(x, 0.85, z);
    parent.add(root);
    return root;
  };
  const falls = group("emerald-waterfall", 10, -6.5);
  for (const x of [-0.5, 0.5]) {
    const cliff = boardPart(falls, new THREE.DodecahedronGeometry(0.7, 0), "#496a60", x, 0.5, 0);
    cliff.scale.y = 1.6;
  }
  const water = boardPart(falls, new THREE.PlaneGeometry(0.44, 1.5), "#8ce2df", 0, 0.62, 0.55);
  water.material = water.material.clone();
  water.material.transparent = true;
  water.material.opacity = 0.78;
  water.material.side = THREE.DoubleSide;
  water.material.emissive.set("#4d999a");
  water.material.emissiveIntensity = 0.35;
  const foam = boardPart(falls, new THREE.CylinderGeometry(0.59, 0.62, 0.04, 12), "#c3f0e5", 0, -0.01, 0.7);
  for (const x of [-0.9, 0.85]) {
    boardPart(falls, new THREE.CylinderGeometry(0.06, 0.1, 1, 6), "#79543c", x, 0.5, -0.6);
    boardPart(falls, new THREE.ConeGeometry(0.44, 2.1, 6), "#316d54", x, 1.6, -0.6);
  }
  const port = group("amber-port", 9.1, 7.7);
  boardPart(port, new THREE.BoxGeometry(2.2, 0.15, 0.65), "#9f7446", 0, 0.02, 0);
  for (const x of [-0.85, 0, 0.85])
    boardPart(port, new THREE.BoxGeometry(0.1, 0.65, 0.1), "#594b3b", x, -0.14, 0.26);
  for (const x of [-0.65, 0.2])
    boardPart(port, new THREE.BoxGeometry(0.32, 0.34, 0.33), "#d2a46a", x, 0.27, -0.06);
  const mast = boardPart(port, new THREE.CylinderGeometry(0.035, 0.055, 1.6, 6), "#685342", 1, 0.77, 0);
  boardPart(mast, new THREE.BoxGeometry(0.37, 0.25, 0.025), "#f2d49b", 0.18, 0.6, 0);
  const mist = group("violet-mist", -8.8, 6.5);
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), new THREE.MeshBasicMaterial({ color: "#c1b6dc", transparent: true, opacity: 0.12, depthWrite: false }));
    cloud.scale.set(1.45, 0.15, 0.65);
    mist.add(cloud);
    clouds.push(cloud);
  }
  const mine = group("lunar-mine", -8.5, -7.6);
  boardPart(mine, new THREE.DodecahedronGeometry(0.9, 0), "#416574", 0, 0.35, 0);
  boardPart(mine, new THREE.BoxGeometry(0.64, 0.78, 0.05), "#142b3c", 0, 0.23, 0.78);
  for (const x of [-0.4, 0.4])
    boardPart(mine, new THREE.BoxGeometry(0.13, 1.1, 0.15), "#a68b61", x, 0.38, 0.8);
  boardPart(mine, new THREE.BoxGeometry(1, 0.14, 0.2), "#d9c291", 0, 0.93, 0.8);
  for (const x of [-0.22, 0.22])
    boardPart(mine, new THREE.BoxGeometry(0.06, 0.04, 1.6), "#b0bdc0", x, -0.01, 1.3);
  const crystals: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  for (let i = 0; i < 5; i++) {
    const crystal = boardPart(mine, new THREE.OctahedronGeometry(0.22), i % 2 ? "#a6e6e1" : "#b1cbff", Math.cos(i * 2.3) * 0.9, 0.35, Math.sin(i * 2.3) * 0.55);
    crystal.scale.y = 1.5 + i * 0.17;
    crystal.material = crystal.material.clone();
    crystal.material.emissive.set("#3a909d");
    crystal.material.emissiveIntensity = 0.6;
    crystals.push(crystal);
  }
  return (time: number, reduced: boolean) => {
    const clock = reduced ? 0 : time;
    water.scale.y = 1 + Math.sin(clock * 3) * 0.025;
    foam.scale.setScalar(1 + Math.sin(clock * 2) * 0.05);
    clouds.forEach((cloud, i) => {
      cloud.position.set(-2 + (i * 0.71 + clock * 0.23) % 4, 0.25 + Math.sin(i) * 0.12, (i % 3 - 1) * 0.62);
    });
    crystals.forEach((crystal, i) => { crystal.material.emissiveIntensity = 0.6 + Math.sin(clock * 1.7 + i) * 0.2; });
  };
}
