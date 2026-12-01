import * as THREE from "three";
import type { Job } from "../../shared/types.ts";
import { boardPart } from "./board-world.ts";

const gold = "#e9b563";
const leather = "#594437";
const skin = "#ebb98e";
const faceShadow = "#483739";
const fabricByJob: Record<Job, string> = {
  knight: "#253c60", mage: "#604877", ranger: "#405944",
  berserker: "#8c432a", paladin: "#f0dbab", assassin: "#3e304b", monk: "#2c716b",
  cleric: "#9cb9d9", druid: "#63823f", gunslinger: "#885034", warlock: "#514065",
};

export class HeroFigure extends THREE.Group {
  private body = new THREE.Group();
  private feet: THREE.Group[] = [];
  private shoulders: THREE.Group[] = [];
  private halo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private gem?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private recovering = false;
  private pathCrest: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshStandardMaterial>;

  constructor(color: string, job: Job) {
    super();
    this.add(this.body);
    this.pathCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11),
      new THREE.MeshStandardMaterial({ color: "#f6bd73", emissive: "#bf7638", emissiveIntensity: 0.45 }));
    this.pathCrest.position.set(0, 1.05, 0.3);
    this.pathCrest.visible = false;
    this.body.add(this.pathCrest);
    const b = this.body;
    const fabric = fabricByJob[job];
    boardPart(this, new THREE.CylinderGeometry(0.45, 0.49, 0.09, 12), "#26333b", 0, 0.047);
    boardPart(this, new THREE.CylinderGeometry(0.425, 0.44, 0.065, 12), color, 0, 0.111);
    this.halo = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.55, 36),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, side: THREE.DoubleSide }),
    );
    this.halo.rotation.x = -Math.PI / 2;
    this.halo.position.y = 0.035;
    this.add(this.halo);

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.112, 0.58, 0);
      b.add(leg);
      this.feet.push(leg);
      boardPart(leg, new THREE.CapsuleGeometry(0.084, 0.22, 2, 5), fabric, 0, -0.16);
      boardPart(leg, new THREE.BoxGeometry(0.18, 0.15, 0.3), leather, 0, -0.352, 0.052);
      const arm = new THREE.Group();
      arm.position.set(side * 0.28, 1.033, 0);
      b.add(arm);
      this.shoulders.push(arm);
      const sleeve = boardPart(arm, new THREE.CapsuleGeometry(0.096, 0.24, 2, 6),
        job === "knight" ? "#8a9da7" : fabric, side * 0.053, -0.17, 0.027);
      sleeve.rotation.z = side * 0.22;
      boardPart(arm, new THREE.SphereGeometry(0.095, 6, 5), skin, side * 0.075, -0.32, 0.07);
    }

    const coat = boardPart(b, new THREE.CylinderGeometry(0.26, job === "mage" ? 0.36 : 0.24, 0.57, 7),
      fabric, 0, 0.83);
    coat.scale.z = 0.69;
    const cape = boardPart(b, new THREE.CylinderGeometry(0.22, 0.32, 0.67, 5), fabric, 0, 0.83, -0.16);
    cape.rotation.x = 0.18;
    cape.scale.z = 0.31;
    const sash = boardPart(b, new THREE.CylinderGeometry(0.254, 0.254, 0.087, 8), color, 0, 0.75);
    sash.scale.z = 0.73;
    boardPart(b, new THREE.BoxGeometry(0.115, 0.09, 0.035), gold, 0, 0.76, 0.193);
    const head = boardPart(b, new THREE.SphereGeometry(0.205, 9, 7), skin, 0, 1.33, 0.036);
    head.scale.set(0.89, 1.04, 0.88);
    for (const side of [-1, 1])
      boardPart(b, new THREE.SphereGeometry(0.022, 6, 4), faceShadow, side * 0.07, 1.35, 0.198);

    if (job === "knight") this.armored(color);
    else if (job === "paladin") this.armored(color, "#f0dbab");
    else if (job === "mage") this.enchanted(fabric);
    else if (job === "ranger") this.archer(fabric, color);
    else this.specialist(job, fabric);
  }

  private armored(color: string, metal = "#aebfc0") {
    const b = this.body;
    const plate = boardPart(b, new THREE.DodecahedronGeometry(0.31), metal, 0, 0.96, 0.083);
    plate.scale.set(0.96, 1.03, 0.49);
    boardPart(b, new THREE.SphereGeometry(0.224, 9, 7), metal, 0, 1.445, 0.012);
    boardPart(b, new THREE.BoxGeometry(0.29, 0.101, 0.07), "#40525e", 0, 1.367, 0.2);
    boardPart(b, new THREE.BoxGeometry(0.04, 0.105, 0.026), gold, 0, 1.375, 0.242);
    const plume = boardPart(b, new THREE.SphereGeometry(0.21, 7, 5), color, 0, 1.688, -0.077);
    plume.scale.set(0.43, 0.57, 1.04);
    for (const arm of this.shoulders)
      boardPart(arm, new THREE.DodecahedronGeometry(0.158), "#b2c1b8");
    const swordArm = this.shoulders[1];
    boardPart(swordArm, new THREE.BoxGeometry(0.105, 0.66, 0.035), "#e2eeea", 0.14, -0.058, 0.115)
      .rotation.z = -0.24;
    boardPart(swordArm, new THREE.BoxGeometry(0.23, 0.055, 0.075), gold, 0.092, -0.31, 0.114);
    const shape = new THREE.Shape();
    shape.moveTo(-0.24, 0.178);
    shape.lineTo(0.24, 0.178);
    shape.lineTo(0.18, -0.08);
    shape.lineTo(0, -0.29);
    shape.lineTo(-0.18, -0.08);
    shape.closePath();
    const shield = boardPart(this.shoulders[0],
      new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }),
      gold, -0.14, -0.18, 0.188);
    const badge = boardPart(shield, new THREE.CylinderGeometry(0.12, 0.12, 0.03, 5), color, 0, -0.015, 0.045);
    badge.rotation.x = Math.PI / 2;
  }

  private specialist(job: Exclude<Job, "knight" | "paladin" | "mage" | "ranger">, fabric: string) {
    const b = this.body;
    const hand = this.shoulders[1];
    switch (job) {
      case "berserker":
        boardPart(b, new THREE.ConeGeometry(0.14, 0.31, 6), "#af5831", 0, 1.59, 0);
        boardPart(hand, new THREE.CylinderGeometry(0.045, 0.045, 1.02, 6), leather, 0.16, -0.16, 0.16);
        boardPart(hand, new THREE.BoxGeometry(0.39, 0.28, 0.08), "#c2c7c1", 0.29, 0.26, 0.16).rotation.z = -0.2;
        break;
      case "assassin":
        boardPart(b, new THREE.ConeGeometry(0.29, 0.39, 7), fabric, 0, 1.58, -0.045);
        boardPart(b, new THREE.BoxGeometry(0.27, 0.1, 0.07), fabric, 0, 1.285, 0.19);
        for (const arm of this.shoulders)
          boardPart(arm, new THREE.BoxGeometry(0.075, 0.31, 0.04), "#becada", 0, -0.42, 0.14).rotation.z = 0.45;
        break;
      case "monk":
        boardPart(b, new THREE.CylinderGeometry(0.201, 0.202, 0.065, 9), fabric, 0, 1.45, 0.04);
        for (const arm of this.shoulders)
          boardPart(arm, new THREE.DodecahedronGeometry(0.13), "#d7c9a9", 0, -0.3, 0.12);
        break;
      case "cleric":
        this.enchanted(fabric);
        boardPart(b, new THREE.ConeGeometry(0.22, 0.32, 5), "#e8e1be", 0, 1.61, 0.04);
        break;
      case "druid":
        this.enchanted(fabric);
        for (const side of [-1, 1])
          boardPart(b, new THREE.ConeGeometry(0.07, 0.44, 5), "#ac8859", side * 0.19, 1.63, -0.07).rotation.z = -side * 0.39;
        break;
      case "gunslinger":
        boardPart(b, new THREE.CylinderGeometry(0.34, 0.34, 0.043, 11), fabric, 0, 1.48, 0.03);
        boardPart(b, new THREE.CylinderGeometry(0.173, 0.21, 0.19, 9), fabric, 0, 1.56, 0.03);
        boardPart(hand, new THREE.BoxGeometry(0.11, 0.14, 0.45), "#b89457", 0.1, -0.29, 0.31);
        break;
      case "warlock":
        boardPart(b, new THREE.ConeGeometry(0.27, 0.54, 7), fabric, 0, 1.65, -0.06);
        boardPart(hand, new THREE.BoxGeometry(0.27, 0.075, 0.23), "#8d6fbd", 0.11, -0.26, 0.25).rotation.x = 0.32;
        boardPart(hand, new THREE.OctahedronGeometry(0.13), "#89c989", 0.11, -0.04, 0.25);
        break;
    }
  }

  private enchanted(fabric: string) {
    const b = this.body;
    const hood = boardPart(b, new THREE.SphereGeometry(0.255, 9, 7), fabric, 0, 1.42, -0.046);
    hood.scale.set(0.97, 1.22, 0.83);
    boardPart(b, new THREE.OctahedronGeometry(0.069), gold, 0, 1.1, 0.21);
    const staff = this.shoulders[1];
    boardPart(staff, new THREE.CylinderGeometry(0.032, 0.046, 1.43, 6), "#6a493b", 0.16, -0.16, 0.116);
    boardPart(staff, new THREE.CylinderGeometry(0.075, 0.065, 0.085, 8), gold, 0.16, 0.5, 0.116);
    this.gem = boardPart(staff, new THREE.OctahedronGeometry(0.155), "#b9eeff", 0.16, 0.68, 0.116);
    this.gem.material = new THREE.MeshStandardMaterial({
      color: "#a7efff", emissive: "#4ecbdd", emissiveIntensity: 0.65, roughness: 0.28,
    });
  }

  private archer(fabric: string, color: string) {
    const b = this.body;
    const hood = boardPart(b, new THREE.ConeGeometry(0.31, 0.39, 7), fabric, 0, 1.59, -0.028);
    hood.rotation.x = -0.21;
    boardPart(b, new THREE.CylinderGeometry(0.243, 0.236, 0.075, 8), "#ae7657", 0, 1.115, 0.019);
    const quiver = boardPart(b, new THREE.CylinderGeometry(0.088, 0.072, 0.56, 7), leather, 0.23, 1.08, -0.24);
    quiver.rotation.z = -0.48;
    for (const x of [-0.06, 0, 0.06])
      boardPart(quiver, new THREE.BoxGeometry(0.032, 0.18, 0.055), color, x, 0.31);
    const hand = this.shoulders[1];
    const arc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.10, 0.26, 0.11),
      new THREE.Vector3(0.23, 0.069, 0.155),
      new THREE.Vector3(0.32, -0.22, 0.155),
      new THREE.Vector3(0.22, -0.47, 0.145),
      new THREE.Vector3(0.105, -0.61, 0.11),
    ]);
    boardPart(hand, new THREE.TubeGeometry(arc, 12, 0.034, 5, false), "#c59d60");
    boardPart(hand, new THREE.CylinderGeometry(0.009, 0.009, 0.87, 5), "#eddfac", 0.103, -0.176, 0.109);
  }

  setPath(path?: 0 | 1) {
    this.pathCrest.visible = path !== undefined;
    this.pathCrest.material.color.set(path === 1 ? "#9bd8ec" : "#f6bd73");
    this.pathCrest.material.emissive.set(path === 1 ? "#477da1" : "#bf7638");
  }

  setRecovering(recovering: boolean) {
    this.recovering = recovering;
    this.body.rotation.z = recovering ? 1.28 : 0;
    this.body.scale.setScalar(recovering ? 0.72 : 1);
  }

  animate(now: number, walking: boolean, active: boolean, reduced: boolean) {
    const stride = walking && !reduced ? Math.sin(now / 62) * 0.53 : 0;
    this.feet.forEach((leg, i) => (leg.rotation.x = i === 0 ? stride : -stride));
    this.shoulders.forEach((arm, i) => (arm.rotation.x = i === 0 ? -stride * 0.48 : stride * 0.48));
    this.body.position.y = this.recovering ? 0.28 : walking && !reduced ? Math.abs(stride) * 0.072 : 0;
    this.halo.visible = !this.recovering && (active || walking);
    const pulse = reduced ? 0.9 : 0.77 + Math.sin(now / 230) * 0.18;
    this.halo.material.opacity = pulse;
    if (this.gem) this.gem.rotation.y = reduced ? 0 : now / 770;
  }

  dispose() {
    this.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.dispose();
    });
    this.halo.material.dispose();
    this.pathCrest.material.dispose();
    this.gem?.material.dispose();
  }
}
