let context: AudioContext | undefined;
let enabled = false;
export function setSound(value: boolean) {
  enabled = value;
  if (value) {
    context ??= new AudioContext();
    void context.resume();
    tone("roll");
  }
  return enabled;
}
export function tone(kind: "roll" | "turn" | "win" | "click") {
  if (!enabled || !context) return;
  const notes =
    kind === "win"
      ? [392, 494, 587, 784]
      : kind === "roll"
        ? [220, 330, 440]
        : kind === "turn"
          ? [523, 659]
          : [440];
  notes.forEach((f, i) => {
    const o = context!.createOscillator(),
      g = context!.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, context!.currentTime + i * 0.1);
    g.gain.exponentialRampToValueAtTime(
      0.06,
      context!.currentTime + i * 0.1 + 0.015,
    );
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      context!.currentTime + i * 0.1 + 0.2,
    );
    o.connect(g);
    g.connect(context!.destination);
    o.start(context!.currentTime + i * 0.1);
    o.stop(context!.currentTime + i * 0.1 + 0.22);
  });
}
