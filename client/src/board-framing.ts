import { PerspectiveCamera, Vector3 } from "three";
import { MAP } from "../../shared/map.ts";
export function fitBoardCamera(camera: PerspectiveCamera, width: number, height: number, top: number, bottom: number) {
  camera.aspect = width / height;
  camera.zoom = Math.min(1, Math.max(0.34, width / height));
  camera.clearViewOffset();
  camera.updateMatrixWorld();
  const points = MAP.map(tile => new Vector3(tile.x, 3.5, tile.z));
  for (let index = 0; index < 32; index++) {
    const angle = index / 32 * Math.PI * 2;
    points.push(new Vector3(Math.cos(angle) * 19, 0, Math.sin(angle) * 19));
  }
  const projectedPoints = points.map(point => point.project(camera));
  const projected = projectedPoints.map(point => (1 - point.y) * height / 2);
  const horizontal = projectedPoints.map(point => point.x * width / 2);
  const low = Math.min(...projected), high = Math.max(...projected);
  const ratio = Math.min((width-32)/(Math.max(...horizontal)-Math.min(...horizontal)), Math.max(60, bottom - top) / (high - low));
  const center = height / 2 + ((low + high) / 2 - height / 2) * ratio;
  camera.zoom *= ratio;
  camera.setViewOffset(width, height, 0, center - (top + bottom) / 2, width, height);
}
