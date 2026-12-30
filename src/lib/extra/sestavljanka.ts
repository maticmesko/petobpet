import { dayNumber, seededRandom } from "./random";
import { dailyScene } from "./scene";
// Sestavljanka: slika, razrezana na nepravilne mnogokotnike. Vse mere so v enotah plošče 1000 × 1250.

export const FIELD_W = 1000,
  FIELD_H = 1250,
  PICTURE = 880;
type Pt = [number, number];
export interface Piece {
  hx: number;
  hy: number;
  x0: number;
  y0: number;
  w: number;
  h: number;
  poly: Pt[];
  adj: number[];
}
export interface JigsawPuzzle {
  image: string;
  title: string;
  pieces: Piece[];
  order: number[];
  wave: number;
  cell: number;
}
export interface JigsawState {
  /** Središče vsakega kosa na plošči. */
  pos: Pt[];
  /** Skupina povezanih kosov; −1 pomeni, da kos še ni na plošči. */
  grp: number[];
  next: number;
  /** Namig: kos `a` spada h kosu `b`. */
  ghost: [number, number] | null;
}

function cut(S: number, n: number, R: () => number): Piece[] {
  const seeds: Pt[] = [];
  while (seeds.length < n) {
    let best: Pt = [0, 0],
      far = -1;
    for (let k = 0; k < 14; k++) {
      const p: Pt = [S * (0.04 + R() * 0.92), S * (0.04 + R() * 0.92)];
      const d = Math.min(1e9, ...seeds.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
      if (d > far) {
        far = d;
        best = p;
      }
    }
    seeds.push(best);
  }
  const clip = (poly: Pt[], nx: number, ny: number, c: number) => {
    const out: Pt[] = [];
    poly.forEach((P, k) => {
      const Q = poly[(k + 1) % poly.length],
        dp = nx * P[0] + ny * P[1] - c,
        dq = nx * Q[0] + ny * Q[1] - c;
      if (dp <= 0) out.push(P);
      if (dp <= 0 !== dq <= 0) {
        const t = dp / (dp - dq);
        out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      }
    });
    return out;
  };
  const polys = seeds.map((a, i) =>
    seeds.reduce<Pt[]>(
      (poly, b, j) => {
        if (i === j) return poly;
        const nx = b[0] - a[0],
          ny = b[1] - a[1];
        return clip(poly, nx, ny, (nx * (a[0] + b[0])) / 2 + (ny * (a[1] + b[1])) / 2);
      },
      [
        [0, 0],
        [S, 0],
        [S, S],
        [0, S],
      ],
    ),
  );
  const eps = S * 0.003,
    adj: number[][] = polys.map(() => []);
  polys.forEach((A, i) =>
    polys.forEach((B, j) => {
      if (j <= i) return;
      const shared = A.filter((p) =>
        B.some((q) => Math.abs(p[0] - q[0]) < eps && Math.abs(p[1] - q[1]) < eps),
      ).length;
      if (shared >= 2) {
        adj[i].push(j);
        adj[j].push(i);
      }
    }),
  );
  return polys.map((poly, i) => {
    let ar = 0,
      cx = 0,
      cy = 0;
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length],
        cr = p[0] * q[1] - q[0] * p[1];
      ar += cr;
      cx += (p[0] + q[0]) * cr;
      cy += (p[1] + q[1]) * cr;
    });
    const xs = poly.map((p) => p[0]),
      ys = poly.map((p) => p[1]),
      x0 = Math.min(...xs),
      y0 = Math.min(...ys);
    return {
      hx: cx / (3 * ar),
      hy: cy / (3 * ar),
      x0,
      y0,
      w: Math.max(...xs) - x0,
      h: Math.max(...ys) - y0,
      poly: poly.map(([x, y]) => [x - x0, y - y0]),
      adj: adj[i],
    };
  });
}
/** Vrstni red prihodov: vsak nov kos meji na katerega od prejšnjih. */
function arrival(pieces: Piece[], R: () => number): number[] {
  const start = Math.floor(R() * pieces.length),
    out = [start],
    seen = new Set(out),
    border = [...pieces[start].adj];
  while (out.length < pieces.length && border.length) {
    const j = border.splice(Math.floor(R() * border.length), 1)[0];
    if (seen.has(j)) continue;
    seen.add(j);
    out.push(j);
    border.push(...pieces[j].adj.filter((k) => !seen.has(k)));
  }
  return out;
}
export interface HandMade {
  src: string;
  title: string;
}
export function generateJigsaw(date: string, handmade: HandMade[] = []): JigsawPuzzle {
  const day = dayNumber(date),
    R = seededRandom(day * 2654435761 + 97),
    n = [12, 14, 15, 17, 18, 20, 22][Math.floor(R() * 7)];
  const pieces = cut(PICTURE, n, R);
  // Vsak dvajseti dan pride na vrsto ena od ročno narisanih slik.
  const special =
    handmade.length && day % 20 === 7 ? handmade[Math.floor(day / 20) % handmade.length] : null;
  const scene = special ? null : dailyScene(day);
  return {
    image: special ? special.src : `data:image/svg+xml,${encodeURIComponent(scene!.svg)}`,
    title: special ? special.title : scene!.title,
    pieces,
    order: arrival(pieces, R),
    wave: n > 16 ? 4 : 3,
    cell: PICTURE / Math.sqrt(n),
  };
}

const PAD = 8;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const members = (s: JigsawState, g: number) => s.grp.flatMap((x, i) => (x === g ? [i] : []));
export const groupsOf = (s: JigsawState) => [...new Set(s.grp.filter((g) => g >= 0))];
export function biggest(s: JigsawState): number {
  const size = new Map<number, number>();
  s.grp.forEach((g) => {
    if (g >= 0) size.set(g, (size.get(g) ?? 0) + 1);
  });
  return [...size].reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 0])[0];
}
export const sizeOf = (s: JigsawState, g: number) => s.grp.filter((x) => x === g).length;

/** Premik skupine, omejen na ploščo. */
export function limitMove(p: JigsawPuzzle, s: JigsawState, g: number, dx: number, dy: number): Pt {
  let l = 1e9,
    t = 1e9,
    r = -1e9,
    b = -1e9;
  for (const i of members(s, g)) {
    const q = p.pieces[i],
      x = s.pos[i][0] - q.hx + q.x0,
      y = s.pos[i][1] - q.hy + q.y0;
    l = Math.min(l, x);
    t = Math.min(t, y);
    r = Math.max(r, x + q.w);
    b = Math.max(b, y + q.h);
  }
  return [
    clamp(dx, PAD - l, Math.max(PAD - l, FIELD_W - PAD - r)),
    clamp(dy, PAD - t, Math.max(PAD - t, FIELD_H - PAD - b)),
  ];
}
export function moveGroup(
  p: JigsawPuzzle,
  s: JigsawState,
  g: number,
  dx: number,
  dy: number,
): JigsawState {
  const [x, y] = limitMove(p, s, g, dx, dy);
  return { ...s, pos: s.pos.map((c, i) => (s.grp[i] === g ? [c[0] + x, c[1] + y] : c)) };
}
function freeSpot(p: JigsawPuzzle, s: JigsawState, rnd: () => number): Pt {
  const pad = p.cell * 0.85,
    busy = s.pos.filter((_, i) => s.grp[i] >= 0);
  let best: Pt = [FIELD_W / 2, FIELD_H / 2],
    far = -1;
  for (let i = 0; i < 80; i++) {
    const q: Pt = [pad + rnd() * (FIELD_W - 2 * pad), pad + rnd() * (FIELD_H - 2 * pad)],
      d = Math.min(1e9, ...busy.map((b) => Math.hypot(b[0] - q[0], b[1] - q[1])));
    if (d > far) {
      far = d;
      best = q;
    }
    if (d > p.cell * 1.8) break;
  }
  return best;
}
/** Na ploščo postavi naslednji val kosov. */
export function release(
  p: JigsawPuzzle,
  s: JigsawState,
  rnd: () => number = Math.random,
): JigsawState {
  let out = s;
  for (let k = 0; k < p.wave && out.next < p.order.length; k++) {
    const i = p.order[out.next],
      spot: Pt = out.next === 0 ? [FIELD_W / 2, FIELD_H / 2] : freeSpot(p, out, rnd),
      g = Math.max(-1, ...out.grp) + 1;
    out = {
      ...out,
      next: out.next + 1,
      pos: out.pos.map((c, j) => (j === i ? spot : c)),
      grp: out.grp.map((c, j) => (j === i ? g : c)),
    };
    out = moveGroup(p, out, g, 0, 0);
  }
  return out;
}
export const initialJigsaw = (p: JigsawPuzzle): JigsawState =>
  release(p, {
    pos: p.pieces.map(() => [0, 0] as Pt),
    grp: p.pieces.map(() => -1),
    next: 0,
    ghost: null,
  });
export function isJigsawState(s: JigsawState, p: JigsawPuzzle): boolean {
  const n = p.pieces.length;
  return (
    Array.isArray(s.pos) &&
    s.pos.length === n &&
    s.pos.every((c) => Array.isArray(c) && c.every(Number.isFinite)) &&
    Array.isArray(s.grp) &&
    s.grp.length === n &&
    s.next >= 1 &&
    s.next <= n &&
    p.order.every((i, k) => s.grp[i] >= 0 === k < s.next)
  );
}

export interface Join {
  dx: number;
  dy: number;
  to: number;
  at: Pt;
  d: number;
}
/** Najbližji pravi sosed skupine v dosegu magneta. */
export function findJoin(p: JigsawPuzzle, s: JigsawState, g: number): Join | null {
  const tol = p.cell * 0.5;
  let best: Join | null = null;
  for (const a of members(s, g))
    for (const b of p.pieces[a].adj) {
      if (s.grp[b] < 0 || s.grp[b] === g) continue;
      const ex = s.pos[b][0] + p.pieces[a].hx - p.pieces[b].hx,
        ey = s.pos[b][1] + p.pieces[a].hy - p.pieces[b].hy,
        d = Math.hypot(s.pos[a][0] - ex, s.pos[a][1] - ey);
      if (d < tol && (!best || d < best.d))
        best = {
          d,
          dx: ex - s.pos[a][0],
          dy: ey - s.pos[a][1],
          to: s.grp[b],
          at: [(ex + s.pos[b][0]) / 2, (ey + s.pos[b][1]) / 2],
        };
    }
  return best;
}
export interface DropResult {
  state: JigsawState;
  joins: Pt[];
  released: boolean;
  complete: boolean;
}
/** Spusti skupino: magnet poveže vse sosede v dosegu, nato pridejo novi kosi ali konec. */
export function drop(
  p: JigsawPuzzle,
  s: JigsawState,
  g: number,
  rnd: () => number = Math.random,
): DropResult {
  let out = s,
    cur = g;
  const joins: Pt[] = [];
  for (let k = 0; k < p.pieces.length; k++) {
    const j = findJoin(p, out, cur);
    if (!j) break;
    const from = cur;
    out = {
      ...out,
      pos: out.pos.map((c, i) => (out.grp[i] === from ? [c[0] + j.dx, c[1] + j.dy] : c)),
      grp: out.grp.map((x) => (x === from ? j.to : x)),
    };
    joins.push(j.at);
    cur = j.to;
  }
  if (out.ghost && out.grp[out.ghost[0]] === out.grp[out.ghost[1]]) out = { ...out, ghost: null };
  if (joins.length) out = moveGroup(p, out, cur, 0, 0);
  const single = groupsOf(out).length === 1,
    released = joins.length > 0 && single && out.next < p.pieces.length;
  if (released) out = release(p, out, rnd);
  return {
    state: out,
    joins,
    released,
    complete: single && !released && out.next >= p.pieces.length,
  };
}
export const isComplete = (p: JigsawPuzzle, s: JigsawState) =>
  s.next >= p.pieces.length && groupsOf(s).length === 1;

/** Prvi namig pokaže obris, drugi kos premakne. `sel` je izbrana skupina. */
export function hintJigsaw(
  p: JigsawPuzzle,
  s: JigsawState,
  sel: number | null,
): { state: JigsawState; moved: number | null; sel: number } | null {
  if (s.ghost && s.grp[s.ghost[0]] !== s.grp[s.ghost[1]]) {
    const [a, b] = s.ghost,
      g = s.grp[a];
    const dx = s.pos[b][0] + p.pieces[a].hx - p.pieces[b].hx - s.pos[a][0],
      dy = s.pos[b][1] + p.pieces[a].hy - p.pieces[b].hy - s.pos[a][1];
    return {
      state: {
        ...s,
        ghost: null,
        pos: s.pos.map((c, i) => (s.grp[i] === g ? [c[0] + dx, c[1] + dy] : c)),
      },
      moved: g,
      sel: g,
    };
  }
  const groups = groupsOf(s),
    big = biggest(s);
  if (groups.length < 2) return null;
  const tryOrder = [
    ...(sel !== null && groups.includes(sel) && sel !== big ? [sel] : []),
    ...groups.filter((g) => g !== big).sort((a, b) => sizeOf(s, a) - sizeOf(s, b)),
  ];
  for (const toBig of [true, false])
    for (const g of tryOrder)
      for (const a of members(s, g))
        for (const b of p.pieces[a].adj)
          if (s.grp[b] >= 0 && s.grp[b] !== g && (!toBig || s.grp[b] === big))
            return { state: { ...s, ghost: [a, b] }, moved: null, sel: g };
  return null;
}
/** Vse skupine razen največje razporedi na prosta mesta. */
export function scatter(
  p: JigsawPuzzle,
  s: JigsawState,
  rnd: () => number = Math.random,
): JigsawState {
  const big = biggest(s);
  let out: JigsawState = { ...s, ghost: null };
  for (const g of groupsOf(s)) {
    if (g === big) continue;
    const lead = members(out, g)[0],
      [x, y] = freeSpot(p, { ...out, grp: out.grp.map((v) => (v === g ? -1 : v)) }, rnd);
    out = moveGroup(p, out, g, x - out.pos[lead][0], y - out.pos[lead][1]);
  }
  return out;
}
/** Sestavljena slika na sredini plošče. */
export function centered(p: JigsawPuzzle): Pt[] {
  return p.pieces.map((q) => [(FIELD_W - PICTURE) / 2 + q.hx, (FIELD_H - PICTURE) / 2 + q.hy]);
}
