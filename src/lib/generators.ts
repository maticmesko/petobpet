// Deterministic per-day generators for FLUX and Planinka.
// All randomness comes from a seed derived from the puzzle date, so every player
// gets the same board on the same day.

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ─── FLUX ───────────────────────────────────────────────────────────────── */
// FLUX je vedno zaklenjen na 4×4 mrežo (previsoke velikosti niso rešljive
// v razumnem času brez papirja). Start with all-lit board, apply k random
// toggles → guaranteed solvable.
export const FLUX_SIZE = 4;
export function generateFlux(dateStr: string): { size: number; initial: boolean[] } {
  const size = FLUX_SIZE;
  const rand = mulberry32(hashSeed("flux:" + dateStr));
  const board = Array.from({ length: size * size }, () => true);
  const toggle = (r: number, c: number) => {
    const flip = (rr: number, cc: number) => {
      if (rr >= 0 && rr < size && cc >= 0 && cc < size) board[rr * size + cc] = !board[rr * size + cc];
    };
    flip(r, c); flip(r - 1, c); flip(r + 1, c); flip(r, c - 1); flip(r, c + 1);
  };
  const k = 6 + Math.floor(rand() * 6); // 6..11 presses
  for (let i = 0; i < k; i++) {
    const r = Math.floor(rand() * size);
    const c = Math.floor(rand() * size);
    toggle(r, c);
  }
  // Ensure not trivially solved
  if (board.every(Boolean)) toggle(0, 0);
  return { size, initial: board };
}

/* ─── PLANINKA ───────────────────────────────────────────────────────────── */
// Backbite randomization of a Hamiltonian snake path on N×N. Places k checkpoints
// (1..k) along the path in order. Uniqueness is not verified (keeps generation fast).

const PEAKS = [
  "Triglav", "Grintovec", "Storžič", "Škrlatica", "Mangart",
  "Stol", "Rombon", "Krn", "Kamniško sedlo", "Prisojnik",
  "Kanin", "Ojstrica", "Peca", "Raduha", "Snežnik",
];

/** Map admin difficulty (1..5) to ranges for grid size N and checkpoint count.
 * Actual values are picked per-day from a deterministic seed, so grids vary
 * between days even at the same difficulty (LinkedIn Zip-like behaviour). */
const DIFFICULTY_RANGES: Record<number, { N: [number, number]; checkpoints: [number, number] }> = {
  1: { N: [5, 6], checkpoints: [4, 5] },
  2: { N: [6, 7], checkpoints: [5, 7] },
  3: { N: [7, 8], checkpoints: [6, 9] },
  4: { N: [8, 9], checkpoints: [8, 11] },
  5: { N: [9, 10], checkpoints: [10, 14] },
};

export function generatePlaninka(
  dateStr: string,
  opts?: { peak?: string; difficulty?: number; N?: number; checkpoints?: number },
): {
  size: number;
  points: { r: number; c: number; n: number }[];
  solution: [number, number][];
  peak_name: string;
} {
  const difficulty = opts?.difficulty && DIFFICULTY_RANGES[opts.difficulty] ? opts.difficulty : 3;
  const range = DIFFICULTY_RANGES[difficulty];
  const shapeRand = mulberry32(hashSeed("planinka-shape:" + dateStr + ":" + difficulty));
  const pickInRange = ([lo, hi]: [number, number]) => lo + Math.floor(shapeRand() * (hi - lo + 1));
  const N = opts?.N ?? pickInRange(range.N);
  const rawCheckpoints = opts?.checkpoints ?? pickInRange(range.checkpoints);
  // Keep checkpoints reasonably spaced along a Hamiltonian path.
  const checkpoints = Math.max(2, Math.min(rawCheckpoints, Math.floor((N * N) / 4)));
  const rand = mulberry32(hashSeed("planinka:" + dateStr + ":" + N + ":" + checkpoints));
  const SIZE = N * N;

  // snake path
  const snake: number[] = [];
  for (let r = 0; r < N; r++) {
    if (r % 2 === 0) for (let c = 0; c < N; c++) snake.push(r * N + c);
    else for (let c = N - 1; c >= 0; c--) snake.push(r * N + c);
  }

  // neighbours
  const NB: number[][] = [];
  for (let i = 0; i < SIZE; i++) {
    const r = Math.floor(i / N), c = i % N;
    const out: number[] = [];
    if (r > 0) out.push((r - 1) * N + c);
    if (r < N - 1) out.push((r + 1) * N + c);
    if (c > 0) out.push(r * N + (c - 1));
    if (c < N - 1) out.push(r * N + (c + 1));
    NB.push(out);
  }

  // backbite: for each iteration pick a random neighbour of one endpoint and
  // reverse the appropriate segment. Preserves Hamiltonian property.
  let path = snake.slice();
  const pos = new Int32Array(SIZE);
  const reindex = () => { for (let i = 0; i < SIZE; i++) pos[path[i]] = i; };
  reindex();
  const iters = 400;
  for (let it = 0; it < iters; it++) {
    const fromStart = rand() < 0.5;
    const end = fromStart ? path[0] : path[SIZE - 1];
    const cands = NB[end];
    const nb = cands[Math.floor(rand() * cands.length)];
    const j = pos[nb];
    if (fromStart) {
      if (j <= 1) continue;
      path = path.slice(0, j).reverse().concat(path.slice(j));
    } else {
      if (j >= SIZE - 2) continue;
      path = path.slice(0, j + 1).concat(path.slice(j + 1).reverse());
    }
    reindex();
  }

  const solution: [number, number][] = path.map((i) => [Math.floor(i / N), i % N]);

  // Pick checkpoints evenly along the path (indexes 0, ~step, 2*step, ..., SIZE-1)
  const points: { r: number; c: number; n: number }[] = [];
  const step = (SIZE - 1) / (checkpoints - 1);
  for (let k = 0; k < checkpoints; k++) {
    const idx = Math.round(k * step);
    const [r, c] = solution[idx];
    points.push({ r, c, n: k + 1 });
  }

  const peak_name = opts?.peak?.trim() || PEAKS[hashSeed("peak:" + dateStr) % PEAKS.length];
  return { size: N, points, solution, peak_name };
}
