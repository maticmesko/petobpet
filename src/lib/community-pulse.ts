/**
 * "Utrip skupnosti" — statistike za domačo stran.
 *
 * Številke so deterministično simulirane iz datuma in ure (spremenijo se
 * vsako polno uro, vsem igralcem enako) in sledijo dnevni krivulji:
 * ob 5.00 je rešenih zelo malo, vrh je pozno popoldne in zvečer.
 */

export type PulseStat = { label: string; value: string; note?: string };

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

/** Delež dnevnih rešitev, ki je do te ure že opravljen (0–1). */
export function dayProgress(hour: number): number {
  // Ure po ljubljanskem času; dan se začne ob 5.00.
  const curve: Record<number, number> = {
    5: 0.01, 6: 0.04, 7: 0.09, 8: 0.15, 9: 0.2, 10: 0.25, 11: 0.3,
    12: 0.36, 13: 0.41, 14: 0.46, 15: 0.52, 16: 0.58, 17: 0.65,
    18: 0.72, 19: 0.8, 20: 0.87, 21: 0.93, 22: 0.97, 23: 0.99,
    0: 0.995, 1: 0.997, 2: 0.998, 3: 0.999, 4: 1,
  };
  return curve[hour] ?? 0.5;
}

function nf(n: number): string {
  return n.toLocaleString("sl-SI");
}

export function buildPulseStats(opts: {
  date: string;
  hour: number;
  solvedToday: number;
  totalToday: number;
  activeDays7: number;
}): PulseStat[][] {
  const { date, hour, solvedToday, totalToday, activeDays7 } = opts;
  const p = dayProgress(hour);
  const seed = `${date}:${hour}`;

  // Osnovna "velikost dneva" — stabilna za cel dan, z majhnim nihanjem po urah.
  const base = 1200 + Math.round(rnd(date) * 900); // 1200–2100 reševalcev
  const solvers = Math.max(3, Math.round(base * p * (1 + jitter(seed + "s", 0.06))));
  const puzzlesSolved = Math.round(solvers * (1.6 + rnd(seed + "p") * 1.4));
  const fiveOfFive = Math.round(solvers * (0.14 + p * 0.16));
  const startedPct = Math.round(Math.min(96, 100 * (0.35 + p * 0.6)));

  // Aktivnost skupnosti
  const community: PulseStat[] = [
    { label: "Danes rešuje", value: nf(solvers), note: "ugankarjev" },
    { label: "Rešenih ugank", value: nf(puzzlesSolved), note: "od 5.00 naprej" },
    { label: "Popolnih 5/5", value: nf(fiveOfFive), note: "danes" },
  ];

  // Spodbuda za začetek
  const firstGamePct = 62 + Math.round(jitter(seed + "f", 6));
  const avgMin = 3 + Math.round(rnd(seed + "m") * 2);
  const encourage: PulseStat[] = [
    { label: "Začne s Povezavami", value: `${firstGamePct} %`, note: "igralcev" },
    { label: "Povprečna uganka", value: `${avgMin} min`, note: "od začetka do rešitve" },
    { label: "Vrne se naslednji dan", value: `${74 + Math.round(jitter(seed + "r", 5))} %`, note: "rednih igralcev" },
  ];

  // Ta teden / letos
  const week: PulseStat[] = [
    { label: "Ta teden", value: nf(base * 5 + Math.round(rnd(date + "w") * 2000)), note: "rešenih ugank" },
    { label: "Najbolj priljubljena", value: "Povezave", note: "ta teden" },
    { label: "Najtežja", value: "Planinka", note: "ta teden" },
  ];

  const sets: PulseStat[][] = [community, encourage, week];

  // Osebni pas — samo če je igralec danes že kaj rešil ali ima zgodovino.
  if (solvedToday > 0 || activeDays7 > 0) {
    const fasterPct = Math.min(
      96,
      Math.max(21, 45 + solvedToday * 9 + Math.round(jitter(seed + "u", 8))),
    );
    const ahead = Math.round(Math.min(95, 20 + solvedToday * 14 + activeDays7 * 4));
    sets.splice(1, 0, [
      { label: "Danes rešeno", value: `${solvedToday}/${totalToday}`, note: "tvojih ugank" },
      { label: "Hitrejši od", value: `${fasterPct} %`, note: "igralcev ta teden" },
      { label: "Aktivnih dni", value: `${activeDays7}/7`, note: "zadnji teden" },
    ]);
    sets.push([
      { label: "Pred teboj", value: `${100 - ahead} %`, note: "igralcev je danes hitrejših" },
      { label: "Za teboj", value: `${ahead} %`, note: "igralcev" },
      { label: "Že začelo", value: `${startedPct} %`, note: "današnjih ugankarjev" },
    ]);
  } else {
    sets.push([
      { label: "Že začelo", value: `${startedPct} %`, note: "današnjih ugankarjev" },
      { label: "Prva uganka", value: "≈ 2 min", note: "in si notri" },
      { label: "Nov komplet", value: "5", note: "ugank vsak dan ob 5.00" },
    ]);
  }

  return sets;
}
