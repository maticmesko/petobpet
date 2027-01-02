/**
 * Kratki, "premium" zvočni učinki za 5/5 praznovanje.
 * Samo Web Audio API — brez posnetkov in brez zunanjih knjižnic.
 */

import { getPuzzleDate } from "@/lib/time";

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

/* ------------------------------------------------------------------ */
/* Dnevni zvočni podpis: isti motiv, vsak dan druga tonaliteta in barva. */
/* ------------------------------------------------------------------ */

export type Timbre = "soft" | "bell" | "marimba" | "glass" | "pluck" | "organ" | "musicbox";
const TIMBRES: Timbre[] = ["soft", "bell", "marimba", "glass", "pluck", "organ", "musicbox"];
/** Zamiki v poltonih od C5; razpon je ozek, da zvok ostane prijeten. */
const KEY_SHIFTS = [0, 2, -3, 5, -2, 3, -5];
const BASE = 523.25;

export interface DaySignature {
  shift: number;
  timbre: Timbre;
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Tonaliteta se vrti tedensko, barva zvoka počasneje — par se ponovi šele po 49 dneh. */
export function daySignature(date: string = getPuzzleDate()): DaySignature {
  const n = dayNumber(date);
  const i = ((n % 7) + 7) % 7;
  const j = (((Math.floor(n / 7) + n * 3) % 7) + 7) % 7;
  return { shift: KEY_SHIFTS[i], timbre: TIMBRES[j] };
}

const hz = (semis: number, sig: DaySignature) => BASE * Math.pow(2, (semis + sig.shift) / 12);

function partial(
  r: { ctx: AudioContext; out: GainNode },
  freq: number,
  at: number,
  dur: number,
  peak: number,
  type: OscillatorType = "sine",
  lowpass?: number,
) {
  const o = r.ctx.createOscillator();
  const g = r.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (lowpass) {
    const f = r.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(lowpass, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(200, freq), at + dur * 0.7);
    o.connect(f).connect(g).connect(r.out);
  } else {
    o.connect(g).connect(r.out);
  }
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** En ton v barvi dneva. */
function voice(freq: number, delay: number, dur: number, peak: number, timbre: Timbre) {
  const r = ready();
  if (!r) return;
  const at = r.ctx.currentTime + delay;
  switch (timbre) {
    case "bell":
      partial(r, freq, at, dur * 1.3, peak);
      partial(r, freq * 2.76, at, dur * 0.6, peak * 0.32);
      partial(r, freq * 5.4, at, dur * 0.3, peak * 0.1);
      break;
    case "marimba":
      partial(r, freq, at, dur * 0.7, peak * 1.1);
      partial(r, freq * 4, at, 0.09, peak * 0.22);
      break;
    case "glass":
      partial(r, freq, at, dur * 1.6, peak * 0.9);
      partial(r, freq * 3, at, dur * 0.9, peak * 0.22);
      break;
    case "pluck":
      partial(r, freq, at, dur * 0.55, peak * 0.75, "sawtooth", freq * 6);
      break;
    case "organ":
      partial(r, freq, at, dur, peak * 0.8);
      partial(r, freq * 2, at, dur, peak * 0.38);
      partial(r, freq * 3, at, dur * 0.8, peak * 0.18);
      break;
    case "musicbox":
      partial(r, freq * 2, at, dur * 0.8, peak * 0.7, "triangle");
      partial(r, freq * 4, at, dur * 0.35, peak * 0.14);
      break;
    default:
      partial(r, freq, at, dur, peak, "triangle");
      partial(r, freq / 2, at, dur * 0.8, peak * 0.25);
  }
}

/** Motiv dneva — isti obris, drugačna tonaliteta in barva. */
const MOTIF = [0, 4, 7, 12];
/** Pentatonika — po en ton za vsako barvno črtico. */
const PENTA_STEPS = [0, 2, 4, 7, 9];

/** Zvok ob rešeni uganki. Pokliče ga samo skupni zaključek, zato se zasliši enkrat. */
export function playSolveChime(date?: string): void {
  if (isCelebrationMuted()) return;
  const sig = daySignature(date);
  MOTIF.forEach((st, i) => voice(hz(st, sig), i * 0.09, 0.5, 0.2, sig.timbre));
}

/** Nevtralen padajoč ton, ko uganka ni rešena. */
export function playMissTone(): void {
  if (isCelebrationMuted()) return;
  tone(392, 0.5, "sine", 0.16, 196);
}

export type AwardTier = "medal" | "streak" | "freeze";

/** Zvok nagrade: večja nagrada, daljši in polnejši motiv. */
export function playAwardCue(tier: AwardTier, date?: string): void {
  if (isCelebrationMuted()) return;
  const sig = daySignature(date);
  if (tier === "medal") {
    [0, 4, 7, 12, 16].forEach((st, i) => voice(hz(st, sig), i * 0.11, 0.7, 0.19, sig.timbre));
    [12, 16, 19, 24].forEach((st) => voice(hz(st, sig), 0.62, 1.1, 0.08, sig.timbre));
    tone(90, 0.4, "sine", 0.16, 50);
  } else if (tier === "streak") {
    [7, 12, 16].forEach((st, i) => voice(hz(st, sig), i * 0.1, 0.55, 0.16, sig.timbre));
  } else {
    [19, 24].forEach((st, i) => voice(hz(st, sig), i * 0.12, 0.7, 0.09, "glass"));
  }
}

export type CelebrationCue =
  "bar0" | "bar1" | "bar2" | "bar3" | "bar4" | "whoosh" | "close" | "sparkle";

export function playCelebrationCue(cue: CelebrationCue): void {
  if (isCelebrationMuted()) return;
  const sig = daySignature();
  switch (cue) {
    case "bar0":
    case "bar1":
    case "bar2":
    case "bar3":
    case "bar4": {
      const i = Number(cue.slice(3));
      voice(hz(PENTA_STEPS[i], sig), 0, 0.34, 0.16, sig.timbre);
      voice(hz(PENTA_STEPS[i] + 12, sig), 0, 0.18, 0.04, sig.timbre);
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
      // Topel akord dneva + globlji impact.
      [-5, -1, 2, 7].forEach((st, i) => voice(hz(st, sig), i * 0.018, 0.55, 0.12, sig.timbre));
      tone(80, 0.35, "sine", 0.18, 45);
      break;
    }
    case "sparkle": {
      voice(hz(19, sig), 0, 0.35, 0.07, sig.timbre);
      voice(hz(24, sig), 0.07, 0.4, 0.045, sig.timbre);
      break;
    }
  }
}
