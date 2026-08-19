import type { CrosswordDir, CrosswordPuzzle, PreparedEntry } from "./types";

export type CellIndex = Record<string, Partial<Record<CrosswordDir, number>>>;

export interface PreparedCrossword {
  puzzle: CrosswordPuzzle;
  rows: number;
  cols: number;
  pat: string[][];
  sol: string[][];
  entries: PreparedEntry[];
  /** Vrstni red vnosov za navigacijo naprej/nazaj. */
  order: PreparedEntry[];
  /** Za vsako črkovno polje: kateri vodoravni/navpični vnos ga pokriva. */
  at: CellIndex;
  /** Za skandinavko: v katerem črnem polju stoji namig (puščica). */
  clueAt: CellIndex;
  /** Za mini/midi: številka v kotu polja. */
  nums: Record<string, number>;
}

export const cellKey = (r: number, c: number) => `${r},${c}`;

export function prepare(puzzle: CrosswordPuzzle): PreparedCrossword {
  const rows = puzzle.rows;
  const cols = puzzle.cols;
  const pat = puzzle.pattern.map((s) => Array.from(s));
  const sol = puzzle.solution.map((s) => Array.from(s));

  const entries: PreparedEntry[] = puzzle.entries.map((e, i) => {
    const cells: Array<[number, number]> = [];
    for (let k = 0; k < e.len; k++) {
      cells.push(e.dir === "H" ? [e.r, e.c + k] : [e.r + k, e.c]);
    }
    return { ...e, i, cells };
  });

  const numbered = typeof puzzle.entries[0]?.num === "number";
  const order = entries.slice().sort((a, b) => {
    if (numbered) return (a.num ?? 0) - (b.num ?? 0) || (a.dir === "H" ? -1 : 1);
    return a.r - b.r || a.c - b.c || (a.dir === "H" ? -1 : 1);
  });

  const at: CellIndex = {};
  const clueAt: CellIndex = {};
  const nums: Record<string, number> = {};

  for (const e of entries) {
    for (const [r, c] of e.cells) {
      const k = cellKey(r, c);
      at[k] = { ...at[k], [e.dir]: e.i };
    }
    const ck = e.dir === "H" ? cellKey(e.r, e.c - 1) : cellKey(e.r - 1, e.c);
    clueAt[ck] = { ...clueAt[ck], [e.dir]: e.i };
    if (typeof e.num === "number") {
      const k = cellKey(e.r, e.c);
      if (!(k in nums)) nums[k] = e.num;
    }
  }

  return { puzzle, rows, cols, pat, sol, entries, order, at, clueAt, nums };
}

export function emptyGrid(rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, () => Array(cols).fill(""));
}

export const SLO_LETTERS = "ABCČDEFGHIJKLMNOPRSŠTUVZŽ";

export const QWERTZ_ROWS: string[][] = [
  ["Q", "W", "E", "R", "T", "Z", "U", "I", "O", "P", "Š"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Č", "Ž"],
  ["Y", "X", "C", "V", "B", "N", "M"],
];

/** Shranjevanje napredka do naslednje objave (isti dan). */
export function loadProgress(id: string, rows: number, cols: number): string[][] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`top5:krizanka:${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { grid?: string[][] };
    const g = parsed.grid;
    if (!Array.isArray(g) || g.length !== rows || g.some((row) => row.length !== cols)) return null;
    return g;
  } catch {
    return null;
  }
}

export function saveProgress(id: string, grid: string[][]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`top5:krizanka:${id}`, JSON.stringify({ grid }));
  } catch {
    /* prostor je lahko poln — napredek preprosto ni shranjen */
  }
}

/** Zaklenjen rezultat križanke: prvi zaključek šteje, pozneje le še ogled. */
export interface CrosswordResult {
  totalMs: number;
  hintsUsed: number;
  gaveUp: boolean;
  at: number;
}

export function loadResult(id: string): CrosswordResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`top5:krizanka:rezultat:${id}`);
    if (!raw) return null;
    const r = JSON.parse(raw) as CrosswordResult;
    if (typeof r?.totalMs !== "number") return null;
    return r;
  } catch {
    return null;
  }
}

export function saveResult(id: string, r: CrosswordResult) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`top5:krizanka:rezultat:${id}`, JSON.stringify(r));
  } catch {
    /* prostor je lahko poln */
  }
}
