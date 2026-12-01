import * as THREE from "three";
import { COLORS } from "../../shared/types.ts";
import { boardPart } from "./board-world.ts";
const box = (parent: THREE.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number) => boardPart(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z);
export class TownDetails {
  private walls = new THREE.Group();
  private towers = new THREE.Group();
  private siege = new THREE.Group();
  private crest: THREE.Mesh;
  private smoke: THREE.Mesh[] = [];
  private people: THREE.Group[] = [];
  constructor(parent: THREE.Object3D) {
    this.walls.name = "city-walls";
    this.towers.name = "city-towers";
    this.siege.name = "siege";
    parent.add(this.walls, this.towers, this.siege);
    for (const x of [-1, 1]) {
      box(this.walls, 0.15, 0.45, 1.5, "#b2b4a1", x, 0.23, 0.03);
      box(this.walls, 0.55, 0.46, 0.15, "#bdc4b0", x * 0.72, 0.23, 0.83);
      const tower = boardPart(this.towers, new THREE.CylinderGeometry(0.24, 0.29, 1.1, 8), "#c8c9b2", x, 0.55, -0.66);
      boardPart(this.towers, new THREE.ConeGeometry(0.34, 0.38, 6), "#3c6371", x, 1.24, -0.66);
      for (const offset of [-0.14, 0.14])
        box(tower, 0.08, 0.15, 0.09, "#e7dcc0", offset, 0.6, 0);
    }
    box(this.walls, 2.1, 0.45, 0.15, "#9caa9c", 0, 0.23, -0.74);
    for (let i = 0; i < 7; i++)
      box(this.walls, 0.13, 0.15, 0.19, "#dfd7b8", -0.9 + i * 0.3, 0.52, -0.74);
    this.crest = boardPart(parent, new THREE.CircleGeometry(0.15, 3), "#ffefae", 0.87, 0.79, 0.59);
    this.crest.name = "owner-crest";
    this.crest.material = (this.crest.material as THREE.MeshStandardMaterial).clone();
    for (let i = 0; i < 5; i++) {
      const smoke = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: "#5b4f5a", transparent: true, opacity: 0.55, depthWrite: false }));
      this.siege.add(smoke);
      this.smoke.push(smoke);
    }
    for (const x of [-0.58, 0.5]) {
      box(this.siege, 0.42, 0.15, 0.28, "#463f43", x, 0.12, 0.7).rotation.z = x;
      box(this.siege, 0.12, 0.75, 0.12, "#493b39", x, 0.36, 0.5).rotation.z = x * 1.5;
      boardPart(this.siege, new THREE.ConeGeometry(0.16, 0.46, 5), "#ff9659", x, 0.38, 0.43);
    }
    for (let i = 0; i < 3; i++) {
      const person = new THREE.Group();
      this.siege.add(person);
      this.people.push(person);
      box(person, 0.11, 0.21, 0.09, ["#bd9675", "#d6c4a1", "#92aeb1"][i], 0, 0.14, 0);
      boardPart(person, new THREE.SphereGeometry(0.07, 6, 4), "#e7ba8b", 0, 0.3, 0);
    }
    this.update(1, undefined, false);
  }
  update(level: number, owner: number | undefined, invaded: boolean) {
    this.walls.visible = level >= 2;
    this.towers.visible = level >= 3;
    this.siege.visible = invaded;
    this.crest.visible = owner !== undefined && !invaded;
    if (owner !== undefined)
      (this.crest.material as THREE.MeshStandardMaterial).color.set(COLORS[owner]);
    if (owner !== undefined && this.crest.userData.owner !== owner) {
      this.crest.geometry.dispose();
      this.crest.geometry = new THREE.CircleGeometry(0.15, owner + 3);
      this.crest.rotation.z = owner * Math.PI / 6;
      this.crest.userData.owner = owner;
    }
  }
  animate(time: number, reduced: boolean) {
    if (!this.siege.visible)
      return;
    const clock = reduced ? 0 : time;
    for (const [i, smoke] of this.smoke.entries()) {
      const phase = (clock * 0.28 + i / this.smoke.length) % 1;
      smoke.position.set(Math.sin(i * 2.4) * 0.4, 0.6 + phase * 2.5, 0.18 + Math.cos(i) * 0.25);
      smoke.scale.setScalar(0.55 + phase * 1.1);
      (smoke.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - phase);
    }
    for (const [i, person] of this.people.entries()) {
      const phase = (clock * 0.4 + i / 3) % 1;
      person.position.set((i - 1) * 0.3 + phase * (i === 1 ? -1.4 : 1.2), 0.02, 0.72 + phase * 1.5);
      person.rotation.z = reduced ? 0 : Math.sin(clock * 16 + i) * 0.1;
    }
  }
}
