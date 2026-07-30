/**
 * Kratki, "premium" zvočni učinki za 5/5 praznovanje.
 * Samo Web Audio API — brez posnetkov in brez zunanjih knjižnic.
 */

const MUTE_KEY = "t5:celebration-muted";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function AC(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

/** Mora se poklicati SINHRONO znotraj uporabnikovega klika (iOS Safari). */
export function unlockCelebrationAudio(): void {
  try {
    const Ctor = AC();
    if (!Ctor) return;
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    // Tih "ping", da se graf zares zbudi.
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.02);
  } catch {
    /* zvok ni na voljo — vizualno mora vseeno delovati */
  }
}

export function isCelebrationMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setCelebrationMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
  }
}

function ready(): { ctx: AudioContext; out: GainNode } | null {
  if (!ctx || !master) {
    unlockCelebrationAudio();
  }
  if (!ctx || !master) return null;
  if (ctx.state === "suspended") void ctx.resume();
  master.gain.value = isCelebrationMuted() ? 0 : 0.5;
  return { ctx, out: master };
}

function tone(freq: number, dur: number, type: OscillatorType, peak: number, slideTo?: number) {
  const r = ready();
  if (!r) return;
  const t = r.ctx.currentTime;
  const o = r.ctx.createOscillator();
  const g = r.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(r.out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Pentatonika — po en ton za vsako barvno črtico. */
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0];

export type CelebrationCue =
  | "bar0"
  | "bar1"
  | "bar2"
  | "bar3"
  | "bar4"
  | "whoosh"
  | "close"
  | "sparkle";

export function playCelebrationCue(cue: CelebrationCue): void {
  if (isCelebrationMuted()) return;
  switch (cue) {
    case "bar0":
    case "bar1":
    case "bar2":
    case "bar3":
    case "bar4": {
      const i = Number(cue.slice(3));
      tone(PENTA[i], 0.32, "triangle", 0.16);
      tone(PENTA[i] * 2, 0.18, "sine", 0.05);
      break;
    }
    case "whoosh": {
      const r = ready();
      if (!r) return;
      const t = r.ctx.currentTime;
      const dur = 0.55;
      const buf = r.ctx.createBuffer(1, Math.floor(r.ctx.sampleRate * dur), r.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
      const src = r.ctx.createBufferSource();
      src.buffer = buf;
      const bp = r.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(400, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.8);
      const g = r.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(g).connect(r.out);
      src.start(t);
      break;
    }
    case "close": {
      // Topel kratek akord + globlji impact.
      [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
        setTimeout(() => tone(f, 0.5, "triangle", 0.12), i * 18);
      });
      tone(80, 0.35, "sine", 0.18, 45);
      break;
    }
    case "sparkle": {
      tone(1567.98, 0.35, "sine", 0.08);
      setTimeout(() => tone(2093.0, 0.4, "sine", 0.05), 70);
      break;
    }
  }
}
