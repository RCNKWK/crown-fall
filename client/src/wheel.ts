import type { Game } from "../../shared/types.ts";

const FULL_TURN = 2 * Math.PI;
const SPIN_MS = 2800;
const HOLD_MS = 850;

export function sameTurn(previous: Game, next: Game) {
  return previous.startedAt === next.startedAt &&
    previous.round === next.round && previous.turn === next.turn;
}

export function rollSpinDuration(
  previous: Game | undefined,
  next: Game,
  serverNow: number,
  reduced: boolean,
) {
  if (previous?.phase !== "roll" || next.phase !== "move" || !sameTurn(previous, next))
    return undefined;
  const timeLeft = Math.min(next.turnEnds, next.deadline) - serverNow;
  return reduced ? 0 : Math.min(SPIN_MS, Math.max(0, timeLeft - 1000));
}

export function wheelAngle(start: number, value: number, progress: number) {
  const target = Math.PI / 2 - ((value - 1) * Math.PI) / 3;
  const distanceToTarget = ((start - target) % FULL_TURN + FULL_TURN) % FULL_TURN;
  const travel = 4 * FULL_TURN + distanceToTarget;
  const remaining = 1 - Math.min(1, Math.max(0, progress));
  return start - travel * (1 - remaining ** 3);
}

export class RollWheel {
  private rotor: HTMLElement;
  private frame = 0;
  private hideTimer = 0;
  private settle?: () => void;

  constructor(private element: HTMLElement) {
    element.innerHTML = `<div class="wheel-dial">
      <div class="wheel-rotor">${Array.from({ length: 6 }, (_, i) =>
        `<span class="wheel-number" style="--sector-angle:${i * 60}deg"><b>${i + 1}</b></span>`,
      ).join("")}</div>
      <span class="wheel-hub">♛</span><span class="wheel-pointer"></span>
    </div>`;
    this.rotor = element.querySelector(".wheel-rotor")!;
  }

  get spinning() {
    return this.settle !== undefined;
  }

  show(value: number, duration: number, reveal: () => void) {
    this.clear();
    this.element.hidden = false;
    const setAngle = (progress: number) =>
      this.rotor.style.setProperty("--wheel-angle", `${wheelAngle(0, value, progress)}rad`);
    this.settle = () => {
      cancelAnimationFrame(this.frame);
      this.settle = undefined;
      setAngle(1);
      this.rotor.children[value - 1].classList.add("landed");
      this.hideTimer = window.setTimeout(() => this.clear(), HOLD_MS);
      reveal();
    };
    if (!duration) {
      this.skip();
      return;
    }
    setAngle(0);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = (now - start) / duration;
      if (progress >= 1) this.skip();
      else {
        setAngle(progress);
        this.frame = requestAnimationFrame(tick);
      }
    };
    this.frame = requestAnimationFrame(tick);
  }

  skip() {
    this.settle?.();
  }

  clear() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.hideTimer);
    this.settle = undefined;
    this.element.hidden = true;
    this.rotor.querySelector(".landed")?.classList.remove("landed");
  }
}
