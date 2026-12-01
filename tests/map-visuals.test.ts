import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, MeshStandardMaterial, Color } from "three";
import { COLORS } from "../shared/types.ts";
import { TownDetails } from "../client/src/board-town-details.ts";
import { buildRegionDetails } from "../client/src/board-atmosphere.ts";
test("town fortifications, owner crests and siege visuals reset as state changes", () => {
  const root = new Group();
  const detail = new TownDetails(root);
  detail.update(1, 0, false);
  assert.equal(root.getObjectByName("city-walls")!.visible, false);
  assert.equal(root.getObjectByName("owner-crest")!.visible, true);
  detail.update(3, 1, true);
  assert.equal(root.getObjectByName("city-walls")!.visible, true);
  assert.equal(root.getObjectByName("city-towers")!.visible, true);
  assert.equal(root.getObjectByName("siege")!.visible, true);
  assert.equal(root.getObjectByName("owner-crest")!.visible, false);
  detail.update(2, 2, false);
  assert.equal(root.getObjectByName("city-towers")!.visible, false);
  assert.equal(root.getObjectByName("siege")!.visible, false);
  assert.equal(root.getObjectByName("owner-crest")!.userData.owner, 2);
  const crest = root.getObjectByName("owner-crest") as Mesh;
  assert.equal((crest.material as MeshStandardMaterial).color.getHex(), new Color(COLORS[2]).getHex());
  detail.update(1, undefined, false);
  assert.equal(root.getObjectByName("owner-crest")!.visible, false);
});
test("regional animated landmarks have stable reduced-motion poses", () => {
  const root = new Group();
  const animate = buildRegionDetails(root);
  for (const name of ["emerald-waterfall", "amber-port", "violet-mist", "lunar-mine"])
    assert.ok(root.getObjectByName(name), name);
  animate(0, true);
  const before = root.toJSON();
  animate(100, true);
  assert.deepEqual(root.toJSON(), before);
  let count = 0;
  root.traverse(object => { if (object instanceof Mesh)
    count++; });
  assert.ok(count > 20);
  assert.ok(count < 120);
});
test("the map camera fits the board between the roster and the action panel", async () => {
  const { PerspectiveCamera, Vector3 } = await import("three");
  const { fitBoardCamera } = await import("../client/src/board-framing.ts");
  for (const [width, height, top, bottom] of [[1152, 900, 90, 490], [390, 844, 195, 450]]) {
    const camera = new PerspectiveCamera(38, width / height, 0.1, 200);
    camera.position.set(27, 45, 36);
    camera.lookAt(0, 0.55, 0);
    fitBoardCamera(camera, width, height, top, bottom);
    for (let index = 0; index < 32; index++) {
      const angle = index / 32 * Math.PI * 2;
      const point = new Vector3(Math.cos(angle) * 19, 0, Math.sin(angle) * 19).project(camera);
      const y = (1 - point.y) * height / 2;
      assert.ok(y >= top - 1 && y <= bottom + 1, `${width} ${y}`);
    }
  }
});
test("expanded map fitting uses available space while keeping horizontal edges visible", async () => {
  const { PerspectiveCamera, Vector3 } = await import("three");
  const { fitBoardCamera } = await import("../client/src/board-framing.ts");
  const camera = new PerspectiveCamera(38, 390 / 844, 0.1, 200);
  camera.position.set(27,45,36);
  camera.lookAt(0,0.55,0);
  fitBoardCamera(camera,390,844,245,475);
  const normalZoom = camera.zoom;
  fitBoardCamera(camera,390,844,135,750);
  assert.ok(camera.zoom > normalZoom);
  for (let index=0;index<32;index++) {
    const angle=index/32*Math.PI*2;
    const point=new Vector3(Math.cos(angle)*19,0,Math.sin(angle)*19).project(camera);
    assert.ok(Math.abs(point.x)<1);
    const y=(1-point.y)*844/2;
    assert.ok(y>=134 && y<=751);
  }
});
