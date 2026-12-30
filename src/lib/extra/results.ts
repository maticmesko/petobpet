import { computeScore } from "@/lib/scoring";
import { EXTRA_KEYS } from "./games";
// Rezultati dodatnih iger. Brskalniško varno.
export const RESULT_GAMES = [
  "nit",
  "stopnice",
  "sestavljanka",
  "cvetober",
  "lestvica",
  "mozaik",
  "kraljice",
  "puscice",
  "sudoku6",
  "sudoku9",
  "mini",
  "midi",
  "skandi",
] as const;
export type ResultGame = (typeof RESULT_GAMES)[number];
export const isResultGame = (k: string): k is ResultGame =>
  (RESULT_GAMES as readonly string[]).includes(k);
/** Igra, pod katero se rezultat šteje v statistiki (obe velikosti sudokuja skupaj). */
export const statsGameOf = (k: string) => (k === "sudoku6" || k === "sudoku9" ? "sudoku" : k);

export interface ExtraResult {
  game: ResultGame;
  date: string;
  solved: boolean;
  durationMs: number;
  hintsUsed: number;
  mistakes: number;
  progress?: number;
}
/** Točke 0–1000. Cvetober in Lestvica štejeta delež opravljenega, ostale igre čas in namige. */
export function extraScore(r: {
  game: string;
  solved: boolean;
  durationMs: number;
  hintsUsed: number;
  progress?: number;
}): number {
  if (r.game === "cvetober") return Math.round(1000 * (r.progress ?? 0));
  if (r.game === "lestvica")
    return Math.max(0, Math.round(1000 * (r.progress ?? 0)) - 50 * r.hintsUsed);
  return computeScore(r);
}

/** Najdaljši čas, ki ga še upoštevamo (igra, odprta čez noč). */
export const MAX_DURATION_MS = 6 * 3600_000;
const SENT = "t5:extraSent";

/** Končane igre na tej napravi, ki še niso bile poslane na strežnik. */
export function unsentLocalResults(): ExtraResult[] {
  const out: ExtraResult[] = [];
  try {
    const sent = new Set<string>(JSON.parse(localStorage.getItem(SENT) || "[]"));
    const own = new Set<string>([
      ...EXTRA_KEYS.filter((k) => k !== "sudoku"),
      "sudoku6",
      "sudoku9",
    ]);
    for (let i = 0; i < localStorage.length; i++) {
      const m = /^t5:([a-z0-9]+):(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i) ?? "");
      if (!m || !own.has(m[1]) || sent.has(`${m[1]}:${m[2]}`)) continue;
      const s = JSON.parse(localStorage.getItem(m[0]) || "null") as {
        start?: number;
        end?: number;
        hints?: number;
        h?: number;
        mist?: number;
        solved?: boolean;
        progress?: number;
        st?: { broken?: number };
      } | null;
      if (!s || typeof s.end !== "number" || typeof s.start !== "number") continue;
      out.push({
        game: m[1] as ResultGame,
        date: m[2],
        solved: s.solved !== false,
        durationMs: Math.max(0, Math.min(MAX_DURATION_MS, s.end - s.start)),
        hintsUsed: s.hints ?? s.h ?? 0,
        mistakes: s.mist ?? s.st?.broken ?? 0,
        ...(typeof s.progress === "number" ? { progress: s.progress } : {}),
      });
    }
  } catch {
    /* shramba ni na voljo */
  }
  return out.slice(0, 200);
}
export function markSent(items: { game: string; date: string }[]) {
  try {
    const sent = new Set<string>(JSON.parse(localStorage.getItem(SENT) || "[]"));
    items.forEach((i) => sent.add(`${i.game}:${i.date}`));
    localStorage.setItem(SENT, JSON.stringify([...sent].slice(-2000)));
  } catch {
    /* ni obvezno */
  }
}
