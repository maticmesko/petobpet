// Puščice engine: deterministic daily 18×18 board, solvable by construction (ported from prototype v4).
export const PC_N = 18;
export type Cell = [number, number];
export interface Arrow {
  id: number;
  cells: Cell[];
}
export interface Difficulty {
  label: string;
  minL: number;
  maxL: number;
  minArrows: number;
  maxFree: number;
  minFree: number;
}
export interface PuscicePuzzle {
  arrows: Arrow[];
  difficulty: Difficulty;
}

const D: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const key = (x: number, y: number) => x + "," + y;

/** Weekly curve: Monday easiest, weekend hardest. */
export function difficultyFor(date: string): Difficulty {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = nedelja
  if (wd === 1 || wd === 2)
    return { label: "Lažje", minL: 2, maxL: 4, minArrows: 55, minFree: 5, maxFree: 99 };
  if (wd === 3 || wd === 4)
    return { label: "Srednje", minL: 3, maxL: 6, minArrows: 50, minFree: 2, maxFree: 4 };
  if (wd === 5) return { label: "Težje", minL: 3, maxL: 7, minArrows: 45, minFree: 1, maxFree: 3 };
  return { label: "Vikend izziv", minL: 4, maxL: 9, minArrows: 35, minFree: 1, maxFree: 2 };
}

export function head(a: Arrow): Cell {
  const p = a.cells[a.cells.length - 2],
    q = a.cells[a.cells.length - 1];
  return [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])];
}

/** First arrow on the ray ahead of the head, or null if the path to the edge is free. */
export function blocker(a: Arrow, arrows: Arrow[], N = PC_N): { id: number; cell: Cell } | null {
  const [dx, dy] = head(a),
    h = a.cells[a.cells.length - 1],
    occ = new Map<string, number>();
  for (const o of arrows)
    if (o.id !== a.id) for (const c of o.cells) occ.set(key(c[0], c[1]), o.id);
  for (let x = h[0] + dx, y = h[1] + dy; x >= 0 && y >= 0 && x < N && y < N; x += dx, y += dy) {
    const id = occ.get(key(x, y));
    if (id !== undefined) return { id, cell: [x, y] };
  }
  return null;
}

function rand(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fastFree(a: Arrow, grid: Int32Array, N: number) {
  const [dx, dy] = head(a),
    h = a.cells[a.cells.length - 1];
  for (let x = h[0] + dx, y = h[1] + dy; x >= 0 && y >= 0 && x < N && y < N; x += dx, y += dy) {
    const id = grid[y * N + x];
    if (id >= 0 && id !== a.id) return false;
  }
  return true;
}

function stuck(arrows: Arrow[], N: number) {
  const grid = new Int32Array(N * N).fill(-1);
  for (const a of arrows) for (const c of a.cells) grid[c[1] * N + c[0]] = a.id;
  let rest = arrows.slice();
  for (;;) {
    const free = rest.filter((a) => fastFree(a, grid, N));
    if (!free.length) return rest;
    for (const a of free) for (const c of a.cells) grid[c[1] * N + c[0]] = -1;
    const ids = new Set(free.map((a) => a.id));
    rest = rest.filter((a) => !ids.has(a.id));
  }
}

function make(seed: number, dif: Difficulty, N: number): Arrow[] | null {
  const R = rand(seed),
    inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N,
    occ = new Set<string>();
  const arrows: Arrow[] = [];
  const order = Array.from({ length: N * N }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const i of order) {
    const s: Cell = [i % N, Math.floor(i / N)];
    if (occ.has(key(...s))) continue;
    const cells: Cell[] = [s];
    occ.add(key(...s));
    let last = D[Math.floor(R() * 4)];
    const maxL = dif.minL + Math.floor(R() * (dif.maxL - dif.minL + 1));
    while (cells.length < maxL) {
      const t = cells[cells.length - 1];
      const op = D.filter(
        (v) => inside(t[0] + v[0], t[1] + v[1]) && !occ.has(key(t[0] + v[0], t[1] + v[1])),
      );
      if (!op.length) break;
      const v = op.includes(last) && R() < 0.55 ? last : op[Math.floor(R() * op.length)];
      const c: Cell = [t[0] + v[0], t[1] + v[1]];
      cells.push(c);
      occ.add(key(...c));
      last = v;
    }
    if (cells.length >= 2) arrows.push({ id: arrows.length, cells });
    else occ.delete(key(...s));
  }
  let ok = false;
  for (let it = 0; it < 600; it++) {
    const rest = stuck(arrows, N);
    if (!rest.length) {
      ok = true;
      break;
    }
    const a = rest[Math.floor(R() * rest.length)];
    if (R() < 0.88) a.cells.reverse();
    else {
      a.cells.pop();
      if (a.cells.length < 2) arrows.splice(arrows.indexOf(a), 1);
    }
  }
  if (!ok || arrows.length < dif.minArrows) return null;
  return arrows.map((a, i) => ({ id: i, cells: a.cells }));
}

function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const cache = new Map<string, PuscicePuzzle>();

/** Same board for every player on a given puzzle date; tuned to the weekday's difficulty. */
export function generatePuscice(date: string, N = PC_N): PuscicePuzzle {
  const hit = cache.get(date);
  if (hit) return hit;
  const dif = difficultyFor(date);
  const base = hashSeed("puscice:" + date);
  let best: Arrow[] | null = null,
    bestDist = Infinity;
  for (let k = 0; k < 12; k++) {
    const arrows = make(base + k, dif, N);
    if (!arrows) continue;
    const free = arrows.filter((a) => !blocker(a, arrows, N)).length;
    const dist =
      free < dif.minFree ? dif.minFree - free : free > dif.maxFree ? free - dif.maxFree : 0;
    if (dist < bestDist) {
      best = arrows;
      bestDist = dist;
    }
    if (dist === 0) break;
  }
  if (!best) best = make(base + 999, { ...dif, minArrows: 1 }, N) ?? [];
  const p = { arrows: best, difficulty: dif };
  cache.set(date, p);
  return p;
}

export function firstFree(arrows: Arrow[], N = PC_N) {
  return arrows.find((a) => !blocker(a, arrows, N)) ?? null;
}
