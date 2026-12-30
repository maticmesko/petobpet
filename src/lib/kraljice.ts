// Kraljice — motor (brez prikaza). N×N mreža z N barvnimi polji; v vsaki
// vrstici, stolpcu in polju natanko ena kraljica, kraljici se ne dotikata.
// Uganka je deterministična iz datuma in ima natanko eno rešitev.

export const KR_SIZE = 6;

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
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface KraljicePuzzle {
  size: number;
  /** Indeks polja za vsako celico (vrstica × size + stolpec). */
  regions: number[];
  /** Stolpec kraljice za vsako vrstico. */
  solution: number[];
}

/** Prešteje rešitve (ustavi se pri `limit`). */
export function countSolutions(size: number, regions: number[], limit = 2): number {
  const cols = new Array(size).fill(false);
  const regs = new Array(size).fill(false);
  let count = 0;
  const go = (r: number, prevC: number) => {
    if (count >= limit) return;
    if (r === size) {
      count++;
      return;
    }
    for (let c = 0; c < size; c++) {
      if (cols[c] || (r > 0 && Math.abs(c - prevC) <= 1)) continue;
      const g = regions[r * size + c];
      if (regs[g]) continue;
      cols[c] = regs[g] = true;
      go(r + 1, c);
      cols[c] = regs[g] = false;
    }
  };
  go(0, -10);
  return count;
}

function randomQueens(size: number, rand: () => number): number[] | null {
  const out: number[] = [];
  const used = new Set<number>();
  const go = (r: number): boolean => {
    if (r === size) return true;
    const order = [...Array(size).keys()].sort(() => rand() - 0.5);
    for (const c of order) {
      if (used.has(c) || (r > 0 && Math.abs(c - out[r - 1]) <= 1)) continue;
      used.add(c);
      out.push(c);
      if (go(r + 1)) return true;
      used.delete(c);
      out.pop();
    }
    return false;
  };
  return go(0) ? out : null;
}

function growRegions(size: number, queens: number[], rand: () => number): number[] {
  const regions = new Array(size * size).fill(-1);
  queens.forEach((c, r) => (regions[r * size + c] = r));
  let left = size * size - size;
  while (left > 0) {
    const frontier: Array<[number, number]> = [];
    for (let i = 0; i < regions.length; i++) {
      if (regions[i] !== -1) continue;
      const r = Math.floor(i / size),
        c = i % size;
      for (const [dr, dc] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const rr = r + dr,
          cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const g = regions[rr * size + cc];
        if (g !== -1) frontier.push([i, g]);
      }
    }
    const [cell, g] = frontier[Math.floor(rand() * frontier.length)];
    regions[cell] = g;
    left--;
  }
  return regions;
}

const cache = new Map<string, KraljicePuzzle>();

export function generateKraljice(dateStr: string, size = KR_SIZE): KraljicePuzzle {
  const key = `${dateStr}:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rand = mulberry32(hashSeed("kraljice:" + key));
  let best: KraljicePuzzle | null = null;
  for (let attempt = 0; attempt < 4000; attempt++) {
    const q = randomQueens(size, rand);
    if (!q) continue;
    const regions = growRegions(size, q, rand);
    best = { size, regions, solution: q };
    if (countSolutions(size, regions) === 1) break;
  }
  cache.set(key, best!);
  return best!;
}

/** Celice s kraljico, ki krši pravila. `marks`: 0 prazno, 1 ×, 2 kraljica. */
export function conflicts(p: KraljicePuzzle, marks: number[]): Set<number> {
  const n = p.size;
  const q = marks.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
  const bad = new Set<number>();
  for (const a of q)
    for (const b of q) {
      if (a >= b) continue;
      const ra = Math.floor(a / n),
        ca = a % n,
        rb = Math.floor(b / n),
        cb = b % n;
      if (
        ra === rb ||
        ca === cb ||
        p.regions[a] === p.regions[b] ||
        (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1)
      ) {
        bad.add(a);
        bad.add(b);
      }
    }
  return bad;
}

export function isSolved(p: KraljicePuzzle, marks: number[]): boolean {
  const q = marks.filter((v) => v === 2).length;
  return q === p.size && conflicts(p, marks).size === 0;
}
