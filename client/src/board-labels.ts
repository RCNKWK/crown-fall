import { Vector3, type Camera } from "three";

interface Label {
  element: HTMLDivElement;
  title: Text;
  position: Vector3;
  height: number;
  player: boolean;
  boss: boolean;
  detail?: HTMLSpanElement;
  service?: HTMLSpanElement;
  visible: boolean;
}
interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const overlaps = (a: Bounds, b: Bounds) =>
  a.left < b.right + 3 && a.right + 3 > b.left &&
  a.top < b.bottom + 3 && a.bottom + 3 > b.top;

export class BoardLabels {
  private layer = document.createElement("div");
  private entries = new Map<string, Label>();
  private point = new Vector3();

  constructor(private host: HTMLElement) {
    this.layer.className = "board-labels";
    this.layer.setAttribute("aria-hidden", "true");
    host.append(this.layer);
  }

  add(key: string, name: string, position: Vector3, height: number, options: { color?: string; boss?: boolean } = {}) {
    const element = document.createElement("div");
    const { color, boss = false } = options;
    element.className = color ? "board-label hero-label" : boss ? "board-label boss-label" : "board-label place-label";
    const title = document.createTextNode(name);
    element.append(title);
    if (color) element.style.setProperty("--player-color", color);
    this.layer.append(element);
    this.entries.set(key, { element, title, position, height, player: !!color, boss, visible: true });
  }

  setPlayer(key: string, own: boolean, active: boolean, recovering: boolean) {
    const element = this.entries.get(key)?.element;
    element?.classList.toggle("is-you", own);
    element?.classList.toggle("is-turn", active);
    element?.classList.toggle("is-recovering", recovering);
  }

  setVisible(key: string, visible: boolean) {
    const entry = this.entries.get(key);
    if (entry) entry.visible = visible;
  }
  setText(key: string, text: string) {
    const entry = this.entries.get(key);
    if (entry && entry.title.data !== text) entry.title.data = text;
  }

  setPlaceService(key: string, text?: string) {
    const entry = this.entries.get(key);
    if (!entry || !text) return;
    if (!entry.service) {
      entry.service = document.createElement("span");
      entry.service.className = "place-service";
      entry.element.append(entry.service);
    }
    entry.service.textContent = text;
  }

  setPlaceDetail(key: string, text?: string, color?: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    const { element } = entry;
    if (text) {
      if (!entry.detail) {
        entry.detail = document.createElement("span");
        entry.detail.className = "place-detail";
        element.append(entry.detail);
      }
      if (entry.detail.textContent !== text) entry.detail.textContent = text;
      element.style.setProperty("--place-color", color ?? "#ead6a8");
    } else if (entry.detail) {
      entry.detail.remove();
      delete entry.detail;
      element.style.removeProperty("--place-color");
    }
  }

  remove(key: string) {
    this.entries.get(key)?.element.remove();
    this.entries.delete(key);
  }

  render(camera: Camera) {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    const priority = (label: Label) => label.boss ? 3 : label.player ? 2 : label.detail ? 1 : 0;
    const labels = [...this.entries.values()].sort((a, b) => priority(b) - priority(a));
    const sizes = labels.map(({ element }) => [element.offsetWidth, element.offsetHeight]);
    const hostBounds = this.host.getBoundingClientRect();
    const reserved: Bounds[] = Array.from(document.querySelectorAll<HTMLElement>("#header,#roster,#actions,#tools"))
      .filter(element => element.offsetWidth && element.offsetHeight)
      .map(element => element.getBoundingClientRect())
      .filter(rect => rect.left < hostBounds.right && rect.right > hostBounds.left && rect.top < hostBounds.bottom && rect.bottom > hostBounds.top)
      .map(rect => ({left:rect.left-hostBounds.left,right:rect.right-hostBounds.left,top:rect.top-hostBounds.top,bottom:rect.bottom-hostBounds.top}));
    const used: Bounds[] = [...reserved];
    for (const [i, entry] of labels.entries()) {
      const { element, position } = entry;
      const point = this.point.copy(position);
      point.y += entry.height;
      point.project(camera);
      if (!entry.visible || Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) {
        element.style.visibility = "hidden";
        continue;
      }
      const anchorX = (point.x + 1) * width / 2;
      const anchorY = (1 - point.y) * height / 2;
      const [labelWidth, labelHeight] = sizes[i];
      const left = Math.min(width - labelWidth - 2, Math.max(2, anchorX - labelWidth / 2));
      const candidate = (top: number): Bounds => ({
        left, right: left + labelWidth, top, bottom: top + labelHeight,
      });
      const pass = (box: Bounds) =>
        box.top >= 2 && box.bottom < height - 2 && !used.some((other) => overlaps(box, other));
      let found: Bounds | undefined;
      const important = priority(entry) > 0;
      const attempts = important ? 3 : 2;
      for (let step = 0; step < attempts; step++) {
        const box = candidate(anchorY - 6 - labelHeight - step * (labelHeight + 4));
        if (pass(box)) {
          found = box;
          break;
        }
      }
      if (!found && important) {
        for (let step = 0; step < attempts; step++) {
          const box = candidate(anchorY + 6 + step * (labelHeight + 4));
          if (pass(box)) {
            found = box;
            break;
          }
        }
      }
      if (!found) {
        element.style.visibility = "hidden";
        continue;
      }
      const box = found ?? candidate(Math.max(2, anchorY - labelHeight - 6));
      used.push(box);
      const below = box.top > anchorY;
      element.style.visibility = "visible";
      element.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(box.top)}px, 0)`;
      element.style.setProperty("--pin-x", `${Math.round(anchorX - left)}px`);
      element.style.setProperty("--pin-height", `${Math.round(Math.max(4, below ? box.top - anchorY : anchorY - box.bottom))}px`);
      element.classList.toggle("tag-below", below);
    }
  }
}
