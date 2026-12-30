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
      if (rr >= 0 && rr < size && cc >= 0 && cc < size)
        board[rr * size + cc] = !board[rr * size + cc];
    };
    flip(r, c);
    flip(r - 1, c);
    flip(r + 1, c);
    flip(r, c - 1);
    flip(r, c + 1);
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
// Mreža je omejena na največ 7×7 (mobilna berljivost). Težavnost gradimo z
// zaprtimi polji (skalami) in barierami med polji, ne z večjo mrežo.

const PEAKS = [
  "Triglav",
  "Grintovec",
  "Storžič",
  "Škrlatica",
  "Mangart",
  "Stol",
  "Rombon",
  "Krn",
  "Kamniško sedlo",
  "Prisojnik",
  "Kanin",
  "Ojstrica",
  "Peca",
  "Raduha",
  "Snežnik",
];

export type Wall = [number, number, number, number]; // r1,c1,r2,c2 (sosednji polji)

export interface PlaninkaBoard {
  size: number;
  points: { r: number; c: number; n: number }[];
  solution: [number, number][];
  blocked: [number, number][];
  walls: Wall[];
  peak_name: string;
}

/** Težavnost (1..5) → razponi za velikost mreže, skale, bariere in postojanke.
 * Mreža nikoli ne preseže 7×7; teža pride iz skal in barier. */
const DIFFICULTY_RANGES: Record<
  number,
  {
    N: [number, number];
    blocked: [number, number];
    walls: [number, number];
    checkpoints: [number, number];
  }
> = {
  1: { N: [5, 5], blocked: [0, 1], walls: [0, 2], checkpoints: [3, 4] },
  2: { N: [5, 6], blocked: [1, 2], walls: [2, 4], checkpoints: [4, 5] },
  3: { N: [6, 6], blocked: [2, 4], walls: [3, 6], checkpoints: [4, 6] },
  4: { N: [6, 7], blocked: [3, 5], walls: [5, 9], checkpoints: [5, 7] },
  5: { N: [7, 7], blocked: [4, 7], walls: [8, 13], checkpoints: [6, 8] },
};

/** Od 31. 12. 2026 težje Planinke: manj postojank (pot ni očitna), več skal in pregrad.
 *  Starejši dnevi ostanejo enaki, da se arhiv in rezultati ne spremenijo. */
export const PLANINKA_HARD_FROM = "2026-12-31";
const HARD_RANGES: typeof DIFFICULTY_RANGES = {
  1: { N: [6, 6], blocked: [2, 3], walls: [6, 9], checkpoints: [4, 5] },
  2: { N: [7, 7], blocked: [3, 4], walls: [9, 12], checkpoints: [4, 5] },
  3: { N: [7, 7], blocked: [3, 5], walls: [11, 15], checkpoints: [3, 4] },
  4: { N: [7, 7], blocked: [4, 6], walls: [13, 17], checkpoints: [3, 4] },
  5: { N: [7, 7], blocked: [5, 7], walls: [15, 20], checkpoints: [3, 3] },
};

export const PLANINKA_MAX_N = 7;

const wallKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Poišče Hamiltonovo pot čez vsa prosta polja (Warnsdorff + backtracking). */
function findHamiltonian(N: number, blocked: Set<number>, rand: () => number): number[] | null {
  const SIZE = N * N;
  const NB: number[][] = [];
  for (let i = 0; i < SIZE; i++) {
    const r = Math.floor(i / N),
      c = i % N;
    const out: number[] = [];
    if (r > 0) out.push((r - 1) * N + c);
    if (r < N - 1) out.push((r + 1) * N + c);
    if (c > 0) out.push(r * N + (c - 1));
    if (c < N - 1) out.push(r * N + (c + 1));
    NB.push(out.filter((n) => !blocked.has(n)));
  }
  const free: number[] = [];
  for (let i = 0; i < SIZE; i++) if (!blocked.has(i)) free.push(i);
  const target = free.length;
  if (target < 4) return null;
  // vsako prosto polje potrebuje vsaj enega soseda
  if (free.some((f) => NB[f].length === 0)) return null;

  const visited = new Uint8Array(SIZE);
  const path: number[] = [];
  let budget = 120_000;

  const onward = (cell: number) => {
    let n = 0;
    for (const x of NB[cell]) if (!visited[x]) n++;
    return n;
  };

  const dfs = (cell: number): boolean => {
    if (budget-- <= 0) return false;
    visited[cell] = 1;
    path.push(cell);
    if (path.length === target) return true;
    const cands = NB[cell].filter((n) => !visited[n]);
    // Warnsdorff: najprej sosedi z najmanj izhodi
    const scored = cands.map((n) => ({ n, k: onward(n) * 4 + rand() }));
    scored.sort((a, b) => a.k - b.k);
    // slepa ulica: dve prosti polji z ničimi izhodi
    let deadEnds = 0;
    for (const s of scored) if (s.k < 4) deadEnds++;
    if (deadEnds > 1) {
      visited[cell] = 0;
      path.pop();
      return false;
    }
    for (const s of scored) if (dfs(s.n)) return true;
    visited[cell] = 0;
    path.pop();
    return false;
  };

  const starts = free.slice().sort(() => rand() - 0.5);
  for (const s of starts.slice(0, 6)) {
    visited.fill(0);
    path.length = 0;
    budget = 30_000;
    if (dfs(s)) return path.slice();
  }
  return null;
}

export function generatePlaninka(
  dateStr: string,
  opts?: { peak?: string; difficulty?: number; N?: number; checkpoints?: number },
): PlaninkaBoard {
  const difficulty = opts?.difficulty && DIFFICULTY_RANGES[opts.difficulty] ? opts.difficulty : 3;
  const range = (dateStr >= PLANINKA_HARD_FROM ? HARD_RANGES : DIFFICULTY_RANGES)[difficulty];
  const shapeRand = mulberry32(hashSeed("planinka-shape:" + dateStr + ":" + difficulty));
  const pickInRange = ([lo, hi]: [number, number]) => lo + Math.floor(shapeRand() * (hi - lo + 1));
  const N = Math.min(PLANINKA_MAX_N, Math.max(4, opts?.N ?? pickInRange(range.N)));
  const SIZE = N * N;
  const rand = mulberry32(hashSeed("planinka:" + dateStr + ":" + difficulty));

  // Šahovnična pariteta: Hamiltonova pot obstaja le, če se števili polj obeh
  // barv razlikujeta največ za 1. Skale izbiramo tako, da to ostane res —
  // s tem je iskanje poti hitro in skoraj vedno uspešno.
  let totalEven = 0;
  for (let i = 0; i < SIZE; i++) if (((Math.floor(i / N) + (i % N)) & 1) === 0) totalEven++;
  const totalOdd = SIZE - totalEven;

  // 1) Skale — poskusi z želenim številom, po potrebi zmanjšaj do rešljive mreže.
  const wantBlocked = Math.min(pickInRange(range.blocked), Math.floor(SIZE / 6));
  let blockedSet = new Set<number>();
  let path: number[] | null = null;
  for (let b = wantBlocked; b >= 0 && !path; b--) {
    for (let attempt = 0; attempt < 8 && !path; attempt++) {
      const cand = new Set<number>();
      let evenBlocked = 0;
      let guard = 0;
      while (cand.size < b && guard++ < 400) {
        const cell = Math.floor(rand() * SIZE);
        if (cand.has(cell)) continue;
        const r = Math.floor(cell / N),
          c = cell % N;
        // ne postavljaj skal v vogale (pogosto naredijo mrežo nerešljivo)
        const isCorner = (r === 0 || r === N - 1) && (c === 0 || c === N - 1);
        if (isCorner) continue;
        const isEven = ((r + c) & 1) === 0;
        const nextEven = evenBlocked + (isEven ? 1 : 0);
        const nextOdd = cand.size + 1 - nextEven;
        const remaining = b - (cand.size + 1);
        // po zadnji skali mora pariteta prostih polj ostati uravnotežena
        if (Math.abs(totalEven - nextEven - (totalOdd - nextOdd)) > 1 + remaining) continue;
        cand.add(cell);
        evenBlocked = nextEven;
      }
      if (cand.size !== b) continue;
      const evenFree = totalEven - evenBlocked;
      const oddFree = totalOdd - (b - evenBlocked);
      if (Math.abs(evenFree - oddFree) > 1) continue;
      const found = findHamiltonian(N, cand, rand);
      if (found) {
        blockedSet = cand;
        path = found;
      }
    }
  }

  if (!path) {
    blockedSet = new Set();
    path = findHamiltonian(N, blockedSet, rand) ?? [];
  }

  const solution: [number, number][] = path.map((i) => [Math.floor(i / N), i % N]);
  const blocked: [number, number][] = [...blockedSet]
    .sort((a, b) => a - b)
    .map((i) => [Math.floor(i / N), i % N]);

  // 2) Postojanke enakomerno po poti
  const rawCheckpoints = opts?.checkpoints ?? pickInRange(range.checkpoints);
  const checkpoints = Math.max(2, Math.min(rawCheckpoints, Math.floor(path.length / 4)));
  const points: { r: number; c: number; n: number }[] = [];
  const step = (path.length - 1) / (checkpoints - 1);
  for (let k = 0; k < checkpoints; k++) {
    const idx = Math.round(k * step);
    const [r, c] = solution[idx];
    points.push({ r, c, n: k + 1 });
  }

  // 3) Bariere — pregrade med sosednjimi polji, ki v rešitvi nista zaporedni.
  //    Rešitev ostane veljavna, napačne bližnjice pa odpadejo.
  const onPath = new Set<string>();
  for (let i = 1; i < path.length; i++) onPath.add(wallKey(path[i - 1], path[i]));
  const candidates: Wall[] = [];
  for (let i = 0; i < SIZE; i++) {
    if (blockedSet.has(i)) continue;
    const r = Math.floor(i / N),
      c = i % N;
    for (const [nr, nc] of [
      [r, c + 1],
      [r + 1, c],
    ] as Array<[number, number]>) {
      if (nr >= N || nc >= N) continue;
      const j = nr * N + nc;
      if (blockedSet.has(j)) continue;
      if (onPath.has(wallKey(i, j))) continue;
      candidates.push([r, c, nr, nc]);
    }
  }
  const wantWalls = pickInRange(range.walls);
  const shuffled = candidates.sort(() => rand() - 0.5);
  const walls: Wall[] = shuffled.slice(0, Math.min(wantWalls, candidates.length));

  const peak_name = opts?.peak?.trim() || PEAKS[hashSeed("peak:" + dateStr) % PEAKS.length];
  return { size: N, points, solution, blocked, walls, peak_name };
}

/* ─── PREKLOP (FLUX) — načrtovane uganke po težavnosti ─────────────────────── */
// Težavnost 1..5 določa velikost mreže in število potez, potrebnih za rešitev.
export const FLUX_DIFFICULTY: Record<number, { size: number; presses: [number, number] }> = {
  1: { size: 4, presses: [4, 6] },
  2: { size: 5, presses: [6, 9] },
  3: { size: 6, presses: [9, 13] },
  4: { size: 8, presses: [13, 18] },
  5: { size: 10, presses: [18, 26] },
};

/** Deterministična, vedno rešljiva Preklop uganka za dano težavnost in seme. */
export function generateFluxBoard(
  seed: string,
  difficulty: number,
): { size: number; initial: boolean[]; difficulty: number } {
  const d = FLUX_DIFFICULTY[difficulty] ? difficulty : 3;
  const { size, presses } = FLUX_DIFFICULTY[d];
  const rand = mulberry32(hashSeed(`flux2:${seed}:${d}`));
  const board = Array.from({ length: size * size }, () => true);
  const toggle = (r: number, c: number) => {
    const flip = (rr: number, cc: number) => {
      if (rr >= 0 && rr < size && cc >= 0 && cc < size)
        board[rr * size + cc] = !board[rr * size + cc];
    };
    flip(r, c);
    flip(r - 1, c);
    flip(r + 1, c);
    flip(r, c - 1);
    flip(r, c + 1);
  };
  const k = presses[0] + Math.floor(rand() * (presses[1] - presses[0] + 1));
  const used = new Set<number>();
  let guard = 0;
  while (used.size < k && guard++ < 500) {
    const cell = Math.floor(rand() * size * size);
    if (used.has(cell)) continue;
    used.add(cell);
    toggle(Math.floor(cell / size), cell % size);
  }
  if (board.every(Boolean)) toggle(0, 0);
  return { size, initial: board, difficulty: d };
}
