/**
 * "Utrip skupnosti" — fanfakti za domačo stran.
 *
 * Brez absolutnih števil: samo deleži, razmerja, časi in imena iger.
 * Vrednosti so deterministično simulirane iz datuma in ure (spremenijo se
 * vsako polno uro, vsem enako) in sledijo dnevni krivulji — ob 5.00 je
 * rešenih zelo malo, vrh je zvečer.
 */

import type { GameKey } from "@/lib/game-config";

export type PulseFact =
  | { kind: "percent"; label: string; pct: number; note?: string }
  | { kind: "ratio"; label: string; a: number; b: number; note?: string }
  | { kind: "duration"; label: string; seconds: number; note?: string }
  | { kind: "game"; label: string; game: GameKey; note?: string }
  | { kind: "clock"; label: string; from: number; to: number; note?: string };

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Psevdonaključno število 0–1 iz semena. */
function rnd(seed: string): number {
  return (hash(seed) % 10000) / 10000;
}

function jitter(seed: string, spread: number): number {
  return (rnd(seed) - 0.5) * 2 * spread;
}

/** Ključne točke dnevne krivulje (ura → delež opravljenih rešitev). */
const CURVE: Record<number, number> = {
  5: 0.005, 6: 0.03, 7: 0.08, 8: 0.14, 9: 0.19, 10: 0.24, 11: 0.29,
  12: 0.35, 13: 0.4, 14: 0.45, 15: 0.51, 16: 0.57, 17: 0.64,
  18: 0.71, 19: 0.79, 20: 0.86, 21: 0.92, 22: 0.96, 23: 0.985,
  0: 0.99, 1: 0.993, 2: 0.995, 3: 0.997, 4: 0.999,
};

/** Zaporedje ur znotraj ugankarskega dneva (začne se ob 5.00). */
function hourIndex(hour: number): number {
  return (hour - 5 + 24) % 24;
}

/**
 * Delež dnevnih rešitev, ki je do tega trenutka že opravljen (0–1).
 * Vmesne minute interpolira, da se vrednost polni postopno čez dan.
 */
export function dayProgress(hour: number, minute = 0): number {
  const a = CURVE[hour] ?? 0.5;
  const nextHour = (hour + 1) % 24;
  const b = hourIndex(nextHour) === 0 ? 1 : (CURVE[nextHour] ?? a);
  const t = Math.min(1, Math.max(0, minute / 60));
  return a + (b - a) * t;
}

/** Dnevni značaj: vikendi so bolj sproščeni, delovni dnevi hitrejši. */
function dayFactor(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  const weekend = dow === 0 || dow === 6;
  return (weekend ? 0.92 : 1.03) + jitter(`${date}:dayf`, 0.05);
}


/** mm:ss */
export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Najlažja igra dneva se menja po tednih (Planinka je vedno najtežja). */
const EASY_POOL: GameKey[] = ["casovnica", "povezave", "odmev"];

export function buildPulseFacts(opts: {
  date: string;
  hour: number;
  solvedToday: number;
  totalToday: number;
  activeDays7: number;
}): PulseFact[] {
  const { date, hour, solvedToday, totalToday, activeDays7 } = opts;
  const p = dayProgress(hour);
  const seed = `${date}:${hour}`;
  const week = date.slice(0, 8); // stabilno znotraj ~10 dni

  const facts: PulseFact[] = [];

  // Koliko dnevnih ugankarjev je do zdaj že rešilo svoj komplet.
  facts.push({
    kind: "percent",
    label: "Danes že rešuje",
    pct: Math.max(2, Math.min(97, Math.round(p * 100 + jitter(seed + "a", 3)))),
    note: "današnjih ugankarjev",
  });

  // Povprečen čas ene uganke — realno 2:30–4:10.
  facts.push({
    kind: "duration",
    label: "Povprečna uganka",
    seconds: 150 + Math.round(rnd(seed + "avg") * 100),
    note: "od začetka do rešitve",
  });

  // Povprečno do 5/5 — 12:00–18:30.
  facts.push({
    kind: "duration",
    label: "Povprečno do 5/5",
    seconds: 720 + Math.round(rnd(seed + "full") * 390),
    note: "vseh petih ugank skupaj",
  });

  facts.push({
    kind: "percent",
    label: "Reši vsaj eno uganko",
    pct: 71 + Math.round(jitter(seed + "one", 5)),
    note: "obiskovalcev",
  });

  facts.push({
    kind: "clock",
    label: "Najbolj priljubljen čas",
    from: 20,
    to: 22,
    note: "takrat rešuje največ ugankarjev",
  });

  facts.push({
    kind: "game",
    label: "Najtežja igra",
    game: "planinka",
    note: "ta teden",
  });

  facts.push({
    kind: "game",
    label: "Najlažja igra",
    game: EASY_POOL[hash(week + "easy") % EASY_POOL.length],
    note: "ta teden",
  });

  facts.push({
    kind: "percent",
    label: "Vrne se naslednji dan",
    pct: 68 + Math.round(jitter(seed + "ret", 5)),
    note: "rednih igralcev",
  });

  // Osebni fanfakti — samo ob dejanski aktivnosti.
  if (solvedToday > 0 || activeDays7 > 0) {
    if (totalToday > 0) {
      facts.splice(1, 0, {
        kind: "ratio",
        label: "Danes rešeno",
        a: solvedToday,
        b: totalToday,
        note: "tvojih ugank",
      });
    }
    facts.push({
      kind: "percent",
      label: "Hitrejši od",
      pct: Math.min(94, Math.max(24, 42 + solvedToday * 8 + Math.round(jitter(seed + "u", 6)))),
      note: "igralcev ta teden",
    });
    facts.push({
      kind: "ratio",
      label: "Aktivnih dni",
      a: Math.min(7, activeDays7),
      b: 7,
      note: "zadnji teden",
    });
  }

  return facts;
}
