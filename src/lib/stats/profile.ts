import { addDays, isoWeekday } from "@/lib/extra/games";
import { plural } from "@/lib/extra/text";
// Tip igralca: izračunan samo iz odigranih ugank. Brez stranskih učinkov.

export interface Play {
  date: string;
  game: string;
  solved: boolean;
  gaveUp: boolean;
  totalMs: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  at: string | null;
}
export const TRAITS = [
  "natancnost",
  "samostojnost",
  "vztrajnost",
  "rednost",
  "raznolikost",
  "hitrost",
] as const;
export type Trait = (typeof TRAITS)[number];
export type TraitValues = Record<Trait, number>;
export const TRAIT_META: Record<Trait, { name: string; how: string; type: string; lead: string }> =
  {
    natancnost: {
      name: "Natančnost",
      how: "manj napak je več točk",
      type: "Metodik",
      lead: "Rešuješ premišljeno. Raje porabiš minuto več, kot da bi ugibal na slepo.",
    },
    samostojnost: {
      name: "Samostojnost",
      how: "uganke brez namiga",
      type: "Samohodec",
      lead: "Namig ostane nedotaknjen. Do rešitve prideš po svoji poti, četudi traja dlje.",
    },
    vztrajnost: {
      name: "Vztrajnost",
      how: "delež rešenih ugank",
      type: "Vztrajnež",
      lead: "Predaja ni možnost. Ko uganko odpreš, jo tudi rešiš.",
    },
    rednost: {
      name: "Rednost",
      how: "dnevi z vsaj eno uganko",
      type: "Stalni gost",
      lead: "Uganke so del tvojega dneva. Redko mine dan brez vsaj ene.",
    },
    raznolikost: {
      name: "Raznolikost",
      how: "število različnih iger",
      type: "Raziskovalec",
      lead: "Ena igra ni dovolj. Preizkusiš vse, kar je na mizi.",
    },
    hitrost: {
      name: "Hitrost",
      how: "čas glede na običajnega za igro",
      type: "Blisk",
      lead: "Rešitev vidiš hitro in ne odlašaš. Ura je tvoja zaveznica.",
    },
  };
const BIRDS = {
  jutro: {
    type: "Jutranja ptica",
    lead: "Večino ugank rešiš pred deveto. Nova izdaja te pričaka z jutranjo kavo.",
  },
  noc: { type: "Nočna ptica", lead: "Večino ugank rešiš po deseti zvečer, ko je hiša že tiha." },
};
/** Običajen čas reševanja v sekundah; pri njem je hitrost 50. */
const PAR: Record<string, number> = {
  povezave: 180,
  casovnica: 120,
  vijuga: 240,
  odmev: 60,
  planinka: 120,
  flux: 120,
  nit: 120,
  stopnice: 180,
  sestavljanka: 240,
  lestvica: 180,
  mozaik: 240,
  kraljice: 180,
  puscice: 480,
  sudoku: 480,
  mini: 180,
  midi: 420,
  skandi: 1500,
};
const COUNTS_MISTAKES = new Set([
  "povezave",
  "casovnica",
  "odmev",
  "planinka",
  "puscice",
  "nit",
  "lestvica",
]);
/** Običajna vrednost lastnosti: tip določa tista, ki jo igralec najbolj preseže. */
const TYPICAL: TraitValues = {
  natancnost: 75,
  samostojnost: 75,
  vztrajnost: 88,
  rednost: 45,
  raznolikost: 45,
  hitrost: 50,
};
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const pct = (v: number | null) => Math.round(100 * Math.max(0, Math.min(1, v ?? 0)));

export function traits(plays: Play[], days: number): TraitValues {
  const exact = plays.filter((p) => COUNTS_MISTAKES.has(p.game)),
    timed = plays.filter((p) => p.solved && PAR[p.game]);
  return {
    natancnost: pct(mean(exact.map((p) => (p.solved ? Math.max(0, 1 - p.mistakes / 5) : 0)))),
    samostojnost: pct(mean(plays.map((p) => Math.max(0, 1 - p.hintsUsed / 3)))),
    vztrajnost: pct(plays.filter((p) => p.solved).length / Math.max(1, plays.length)),
    rednost: pct(new Set(plays.map((p) => p.date)).size / Math.max(1, days)),
    raznolikost: pct(new Set(plays.map((p) => p.game)).size / 10),
    hitrost: pct(
      mean(
        timed.map((p) => {
          const par = PAR[p.game] * 1000;
          return par / (par + Math.max(0, p.totalMs));
        }),
      ),
    ),
  };
}
function localHour(iso: string): number {
  return (
    Number(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hour12: false,
        timeZone: "Europe/Ljubljana",
      }).format(new Date(iso)),
    ) % 24
  );
}
export interface PlayerType {
  name: string;
  lead: string;
}
export function playerType(plays: Play[], v: TraitValues): PlayerType {
  const hours = plays.filter((p) => p.at).map((p) => localHour(p.at!));
  if (hours.length >= 5) {
    const share = (f: (h: number) => boolean) => hours.filter(f).length / hours.length;
    if (share((h) => h >= 5 && h < 9) >= 0.6)
      return { name: BIRDS.jutro.type, lead: BIRDS.jutro.lead };
    if (share((h) => h >= 22 || h < 3) >= 0.6)
      return { name: BIRDS.noc.type, lead: BIRDS.noc.lead };
  }
  const t = [...TRAITS].sort(
    (a, b) => (v[b] - TYPICAL[b]) / (100 - TYPICAL[b]) - (v[a] - TYPICAL[a]) / (100 - TYPICAL[a]),
  )[0];
  return { name: TRAIT_META[t].type, lead: TRAIT_META[t].lead };
}
/** Kakovost igre 0–1 glede na običajen čas, da dolge igre niso v slabšem položaju. */
function quality(p: Play): number {
  if (p.game === "cvetober") return p.solved ? 0.7 + (0.3 * p.score) / 1000 : p.score / 1000;
  if (!p.solved) return 0;
  const par = (PAR[p.game] ?? 180) * 1000;
  return (
    0.5 + 0.2 * Math.max(0, 1 - p.hintsUsed / 3) + (0.3 * par) / (par + Math.max(0, p.totalMs))
  );
}
const between = (plays: Play[], from: string, to: string) =>
  plays.filter((p) => p.date >= from && p.date <= to);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function isoWeek(date: string): number {
  const thursday = addDays(date, 4 - isoWeekday(date));
  return Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
}
export const MIN_PLAYS = 10;
const MONTH = [
  "Januar",
  "Februar",
  "Marec",
  "April",
  "Maj",
  "Junij",
  "Julij",
  "Avgust",
  "September",
  "Oktober",
  "November",
  "December",
];
const iger = (n: number) => plural(n, "igra", "igri", "igre", "iger");

export interface GameLine {
  game: string;
  note: string;
}
export interface Profile {
  type: PlayerType;
  values: TraitValues;
  /** Prejšnjih 28 dni; null, če je bilo odigranega premalo. */
  previous: TraitValues | null;
  weeks: { label: string; type: string | null; current: boolean }[];
  strong: GameLine[];
  weak: GameLine[];
  report: { title: string; lines: string[] };
  challenge: { game: string; done: number; daysLeft: number };
}
/** Vrne število manjkajočih iger ali celoten profil. */
export function buildProfile(
  all: Play[],
  today: string,
  nameOf: (game: string) => string,
): { missing: number } | Profile {
  const recent = between(all, addDays(today, -27), today);
  if (recent.length < MIN_PLAYS) return { missing: MIN_PLAYS - recent.length };
  const first = all.reduce((m, p) => (p.date < m ? p.date : m), today);
  const values = traits(recent, Math.max(7, Math.min(28, daysBetween(first, today) + 1)));
  const before = between(all, addDays(today, -55), addDays(today, -28));
  const monday = addDays(today, 1 - isoWeekday(today));
  const weeks = [5, 4, 3, 2, 1, 0].map((k) => {
    const from = addDays(monday, -7 * k),
      list = between(all, from, addDays(from, 6));
    return {
      label: `Teden ${isoWeek(from)}`,
      type: list.length >= 5 ? playerType(list, traits(list, 7)).name : null,
      current: k === 0,
    };
  });
  const quarter = between(all, addDays(today, -89), today),
    games = [...new Set(quarter.map((p) => p.game))];
  const lines = games
    .map((g): GameLine & { n: number; q: number } => {
      const list = quarter.filter((p) => p.game === g),
        clean = list.filter((p) => p.solved && !p.hintsUsed).length;
      return {
        game: g,
        n: list.length,
        q: mean(list.map(quality)) ?? 0,
        note: `rešenih ${list.filter((p) => p.solved).length} od ${list.length}, brez namiga ${clean}`,
      };
    })
    .filter((l) => l.n >= 3)
    .sort((a, b) => b.q - a.q);
  const half = Math.min(2, Math.floor(lines.length / 2));
  const strong = lines.slice(0, half),
    weak = half ? lines.slice(-half).reverse() : [];

  const month = today.slice(0, 7),
    thisMonth = all.filter((p) => p.date.startsWith(month)),
    prevMonth = addDays(`${month}-01`, -1).slice(0, 7),
    lastMonth = all.filter((p) => p.date.startsWith(prevMonth));
  const days = new Set(thisMonth.map((p) => p.date)).size,
    passed = Number(today.slice(8));
  const report: string[] = [];
  if (thisMonth.length) {
    const solved = thisMonth.filter((p) => p.solved),
      clean = solved.filter((p) => !p.hintsUsed).length;
    report.push(
      `Igranje v ${plural(days, "dnevu", "dnevih", "dneh", "dneh")} od ${passed}: ${iger(thisMonth.length)}, rešenih ${solved.length}, brez namiga ${clean}.`,
    );
    const faster = games
      .map((g) => {
        const now = thisMonth.filter((p) => p.game === g && p.solved),
          old = lastMonth.filter((p) => p.game === g && p.solved);
        return now.length >= 4 && old.length >= 4
          ? {
              g,
              d: Math.round(
                ((mean(old.map((p) => p.totalMs)) ?? 0) - (mean(now.map((p) => p.totalMs)) ?? 0)) /
                  1000,
              ),
            }
          : null;
      })
      .filter((x): x is { g: string; d: number } => !!x)
      .sort((a, b) => b.d - a.d)[0];
    if (faster && faster.d >= 5)
      report.push(
        `${nameOf(faster.g)} ti gre hitreje kot prejšnji mesec: v povprečju ${faster.d} s manj na uganko.`,
      );
    const top = games
      .map((g) => ({ g, n: thisMonth.filter((p) => p.game === g).length }))
      .sort((a, b) => b.n - a.n)[0];
    if (top && top.n >= 3) report.push(`Največkrat na mizi: ${nameOf(top.g)} (${iger(top.n)}).`);
  }
  const target = weak[0]?.game ?? lines.at(-1)?.game ?? recent[0].game;
  const done = between(all, monday, today).filter(
    (p) => p.game === target && p.solved && !p.hintsUsed,
  ).length;
  return {
    type: playerType(recent, values),
    values,
    previous: before.length >= MIN_PLAYS ? traits(before, 28) : null,
    weeks,
    strong,
    weak,
    report: { title: MONTH[Number(month.slice(5)) - 1], lines: report },
    challenge: { game: target, done: Math.min(3, done), daysLeft: 7 - isoWeekday(today) + 1 },
  };
}
