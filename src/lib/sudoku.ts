// Deterministic daily Sudoku engine (6×6 and 9×9). Pure logic, no UI.
export type SudokuSize = 6 | 9;
export interface SudokuPuzzle {
  n: SudokuSize;
  br: number;
  bc: number;
  sol: number[];
  giv: boolean[];
  level: string;
}

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function shuffle<T>(a: T[], r: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function boxOf(i: number, n: number, br: number, bc: number) {
  return Math.floor(Math.floor(i / n) / br) * 10 + Math.floor((i % n) / bc);
}

/** Counts solutions up to `limit` with simple backtracking. */
function countSolutions(grid: number[], n: number, br: number, bc: number, limit = 2): number {
  const i = grid.indexOf(0);
  if (i < 0) return 1;
  const r = Math.floor(i / n),
    c = i % n,
    b = boxOf(i, n, br, bc);
  let count = 0;
  for (let v = 1; v <= n; v++) {
    let ok = true;
    for (let j = 0; j < n * n && ok; j++) {
      if (grid[j] !== v) continue;
      if (Math.floor(j / n) === r || j % n === c || boxOf(j, n, br, bc) === b) ok = false;
    }
    if (!ok) continue;
    grid[i] = v;
    count += countSolutions(grid, n, br, bc, limit - count);
    grid[i] = 0;
    if (count >= limit) break;
  }
  return count;
}

/** Weekday difficulty: harder toward the weekend. Returns target number of givens. */
function target(n: SudokuSize, date: string) {
  const day = new Date(date + "T12:00:00Z").getUTCDay(); // 0=Sun
  const idx = day === 0 ? 6 : day - 1; // Mon=0..Sun=6
  const levels = ["Lahko", "Lahko", "Srednje", "Srednje", "Težje", "Vikend", "Vikend"];
  const g6 = [20, 19, 17, 16, 15, 14, 13];
  const g9 = [38, 36, 33, 31, 29, 27, 25];
  return { givens: (n === 6 ? g6 : g9)[idx], level: levels[idx] };
}

export function generateSudoku(date: string, n: SudokuSize): SudokuPuzzle {
  const br = n === 6 ? 2 : 3,
    bc = 3;
  const r = rng(hash(`sudoku:${n}:${date}`));
  // Base pattern, then shuffle digits, rows within bands, columns within stacks, bands and stacks.
  const digits = shuffle(
    Array.from({ length: n }, (_, i) => i + 1),
    r,
  );
  const bands = shuffle(
    Array.from({ length: n / br }, (_, i) => i),
    r,
  );
  const stacks = shuffle(
    Array.from({ length: n / bc }, (_, i) => i),
    r,
  );
  const rows = bands.flatMap((b) =>
    shuffle(
      Array.from({ length: br }, (_, i) => b * br + i),
      r,
    ),
  );
  const cols = stacks.flatMap((s) =>
    shuffle(
      Array.from({ length: bc }, (_, i) => s * bc + i),
      r,
    ),
  );
  const pattern = (row: number, col: number) => (bc * (row % br) + Math.floor(row / br) + col) % n;
  const sol: number[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) sol.push(digits[pattern(rows[y], cols[x])]);
  const { givens, level } = target(n, date);
  const grid = [...sol];
  let filled = n * n;
  for (const i of shuffle(
    Array.from({ length: n * n }, (_, k) => k),
    r,
  )) {
    if (filled <= givens) break;
    const keep = grid[i];
    grid[i] = 0;
    if (countSolutions([...grid], n, br, bc) !== 1) grid[i] = keep;
    else filled--;
  }
  return { n, br, bc, sol, giv: grid.map((v) => v > 0), level };
}

export function defaultSize(date: string): SudokuSize {
  const d = new Date(date + "T12:00:00Z").getUTCDay();
  return d === 0 || d === 6 ? 9 : 6;
}
