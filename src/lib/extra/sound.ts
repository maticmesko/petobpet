let ctx: AudioContext | null = null;
/** Kratek ton; zvok je neobvezen, zato napake tiho preskočimo. */
export function tone(
  freq: number,
  dur: number,
  vol: number,
  delay = 0,
  type: OscillatorType = "triangle",
) {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + delay,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* zvok ni obvezen */
  }
}
export const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ni podprto */
  }
};
