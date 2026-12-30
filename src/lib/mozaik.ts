// Mozaik engine: dnevna plošča 30 ploščic iz plasti (prenos iz Claudovega prototipa).
// Vsaka plast ima natanko en par, zato je ploščo vedno mogoče počistiti do konca.
export const MZ_COLS = 5;
export const MZ_ROWS = 6;
export const MZ_N = MZ_COLS * MZ_ROWS;

/** Kategorija plasti: 0 podlaga, 1 velik lik, 2 okvir, 3 drobni lik. */
export interface Layer {
  c: number;
  m: number;
  v: number;
}
export type Tile = Layer[];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const MOTIFS = [5, 6, 6, 6];
const VARIANTS = [
  [0, 1, 2],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 4],
  [0, 1, 2, 3, 4],
];

/** Ista plošča za vse igralce istega dne. */
export function generateMozaik(date: string): Tile[] {
  const r = rng(hash(`mozaik:${date}`));
  const pool = [0, 1, 2, 3].map((c) => {
    const motifs = shuffle(range(MOTIFS[c]), r);
    const out: Layer[] = [];
    for (let i = 0; i < (c ? 8 : 6); i++) {
      const m = motifs[i % motifs.length];
      const taken = out.filter((x) => x.m === m).map((x) => x.v);
      const free = shuffle(
        VARIANTS[c].filter((v) => !taken.includes(v)),
        r,
      );
      if (free.length) out.push({ c, m, v: free[0] });
    }
    return out;
  });

  // Večina ploščic ima tri plasti, tri jih imajo štiri in tri samo dve.
  const counts = Array<number>(MZ_N).fill(3);
  shuffle(range(MZ_N), r)
    .slice(0, 6)
    .forEach((i, k) => {
      counts[i] = k < 3 ? 4 : 2;
    });
  const cats = counts.map((n) => shuffle([0, 1, 2, 3], r).slice(0, n));
  const total = (c: number) => cats.filter((k) => k.includes(c)).length;
  for (let guard = 0; guard < 60; guard++) {
    const odd = [0, 1, 2, 3].filter((c) => total(c) % 2);
    if (!odd.length) break;
    const [a, b] = odd;
    const i = cats.findIndex((k) => k.includes(a) && !k.includes(b));
    if (i < 0) break;
    cats[i][cats[i].indexOf(a)] = b;
  }

  const tiles: Tile[] = range(MZ_N).map(() => []);
  for (let c = 0; c < 4; c++) {
    const list = shuffle(
      range(MZ_N).filter((i) => cats[i].includes(c)),
      r,
    );
    const used: Layer[] = [];
    for (let i = 0; i + 1 < list.length; i += 2) {
      let layer: Layer;
      if (used.length && r() < 0.35) layer = used[Math.floor(r() * used.length)];
      else {
        layer = pool[c][Math.floor(r() * pool[c].length)];
        used.push(layer);
      }
      tiles[list[i]].push(layer);
      tiles[list[i + 1]].push(layer);
    }
  }
  return tiles.map((t) => t.sort((a, b) => a.c - b.c));
}

export const sameLayer = (a: Layer, b: Layer) => a.c === b.c && a.m === b.m && a.v === b.v;
export const commonLayers = (a: Tile, b: Tile) => a.filter((x) => b.some((y) => sameLayer(x, y)));
/** Prva ploščica, ki ima z izbrano vsaj eno enako plast, ali -1. */
export const partnerOf = (tiles: Tile[], i: number) =>
  tiles.findIndex((t, j) => j !== i && commonLayers(tiles[i], t).length > 0);
export const layersLeft = (tiles: Tile[]) => tiles.reduce((n, t) => n + t.length, 0);

/** Par za namig: najprej nadaljevanje verige, sicer katerikoli par. */
export function hintPair(tiles: Tile[], active: number): [number, number] | null {
  if (active >= 0 && tiles[active].length) {
    const j = partnerOf(tiles, active);
    if (j >= 0) return [active, j];
  }
  for (let i = 0; i < tiles.length; i++) {
    const j = partnerOf(tiles, i);
    if (j >= 0) return [i, j];
  }
  return null;
}

/* ---------- Potek igre ---------- */
export interface Move {
  a: number;
  b: number;
  run: number;
}
export interface MozaikState {
  tiles: Tile[];
  active: number;
  chain: number;
  best: number;
  moves: Move[];
  /** Zaporedna številka verige, da sled loči trenutno verigo od prejšnjih. */
  run: number;
  broken: number;
}
export type TapResult =
  | { kind: "select"; hasPair: boolean }
  | { kind: "miss"; lost: number }
  | {
      kind: "match";
      layers: Layer[];
      chain: number;
      end: "none" | "emptied" | "noPair" | "cleared";
    };

export const initialState = (tiles: Tile[]): MozaikState => ({
  tiles,
  active: -1,
  chain: 0,
  best: 0,
  moves: [],
  run: 0,
  broken: 0,
});

export function tapTile(
  s: MozaikState,
  i: number,
): { state: MozaikState; result: TapResult } | null {
  if (!s.tiles[i]?.length || i === s.active) return null;
  if (s.active < 0 || !s.tiles[s.active].length) {
    return {
      state: { ...s, active: i },
      result: { kind: "select", hasPair: partnerOf(s.tiles, i) >= 0 },
    };
  }
  const layers = commonLayers(s.tiles[s.active], s.tiles[i]);
  if (!layers.length) {
    return {
      state: { ...s, active: i, chain: 0, run: s.run + 1, broken: s.broken + (s.chain ? 1 : 0) },
      result: { kind: "miss", lost: s.chain },
    };
  }
  const keep = (l: Layer) => !layers.some((x) => sameLayer(l, x));
  const tiles = s.tiles.map((t, k) => (k === s.active || k === i ? t.filter(keep) : t));
  const chain = s.chain + 1;
  const next: MozaikState = {
    ...s,
    tiles,
    chain,
    active: i,
    best: Math.max(s.best, chain),
    moves: [...s.moves, { a: s.active, b: i, run: s.run }],
  };
  const end = !layersLeft(tiles)
    ? "cleared"
    : !tiles[i].length
      ? "emptied"
      : partnerOf(tiles, i) < 0
        ? "noPair"
        : "none";
  if (end !== "none") Object.assign(next, { active: -1, chain: 0, run: s.run + 1 });
  return { state: next, result: { kind: "match", layers, chain, end } };
}

/* ---------- Risanje ploščic ---------- */
const BASE = ["#D6E3F7", "#B2CAEF", "#E9DCBB"];
const FIGURE = ["#2B4FB8", "#16295E", "#E0A92E", "#FFFFFF", "#7EA2E2"];
const rot4 = (s: string) =>
  [0, 90, 180, 270].map((a) => `<g transform="rotate(${a} 50 50)">${s}</g>`).join("");
const rot8 = (s: string) => rot4(s) + `<g transform="rotate(45 50 50)">${rot4(s)}</g>`;

function baseArt(m: number, c: string) {
  const f = `fill="${c}"`;
  if (m === 0) return `<rect width="100" height="100" ${f}/>`;
  if (m === 1) {
    let s = "";
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2) s += `<rect x="${i * 25}" y="${j * 25}" width="25" height="25"/>`;
    return `<g ${f}>${s}</g>`;
  }
  if (m === 2) return `<g ${f}><path d="M0 0H100L50 50Z"/><path d="M0 100H100L50 50Z"/></g>`;
  if (m === 3) return `<path ${f} fill-rule="evenodd" d="M0 0h100v100H0Z M17 17v66h66V17Z"/>`;
  return `<g ${f} transform="rotate(-45 50 50)">${[-64, -28, 8, 44, 80].map((y) => `<rect x="-40" y="${y}" width="180" height="17"/>`).join("")}</g>`;
}
function largeArt(m: number, c: string) {
  const f = `fill="${c}"`;
  switch (m) {
    case 0:
      return `<path ${f} d="M31 8H69L92 31V69L69 92H31L8 69V31Z"/>`;
    case 1:
      return `<g ${f}><rect x="29" y="29" width="42" height="42"/>${rot4('<circle cx="50" cy="29" r="21"/>')}</g>`;
    case 2:
      return `<g ${f}><rect x="17" y="17" width="66" height="66"/><rect x="17" y="17" width="66" height="66" transform="rotate(45 50 50)"/></g>`;
    case 3:
      return `<path ${f} d="M35 7H65V35H93V65H65V93H35V65H7V35H35Z"/>`;
    case 4:
      return `<g ${f}><circle cx="50" cy="50" r="26"/>${rot8('<circle cx="50" cy="21" r="14"/>')}</g>`;
    default:
      return `<g ${f}>${rot4('<path d="M50 52C35 36 35 17 50 4C65 17 65 36 50 52Z"/>')}</g>`;
  }
}
function frameArt(m: number, c: string) {
  const s = `fill="none" stroke="${c}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  switch (m) {
    case 0:
      return `<circle cx="50" cy="50" r="33" ${s}/>`;
    case 1:
      return `<path ${s} d="M33 12H67L88 33V67L67 88H33L12 67V33Z"/>`;
    case 2:
      return `<g ${s}>${rot4('<path d="M7 32A25 25 0 0 0 32 7"/>')}</g>`;
    case 3:
      return `<g ${s}><rect x="20" y="20" width="60" height="60"/><rect x="20" y="20" width="60" height="60" transform="rotate(45 50 50)"/></g>`;
    case 4:
      return `<path ${s} d="M50 11 89 50 50 89 11 50Z"/>`;
    default:
      return `<path ${s} d="M31 7V93M69 7V93M7 31H93M7 69H93"/>`;
  }
}
function smallArt(m: number, c: string) {
  const f = `fill="${c}"`;
  switch (m) {
    case 0:
      return `<g ${f}>${rot4('<path d="M50 50C43 41 43 30 50 23C57 30 57 41 50 50Z"/>')}</g>`;
    case 1:
      return `<g ${f}>${rot4('<path d="M50 3 60 13 50 23 40 13Z"/>')}</g>`;
    case 2:
      return `<path ${f} d="M44 24H56V44H76V56H56V76H44V56H24V44H44Z"/>`;
    case 3:
      return `<g ${f}>${rot4('<circle cx="15" cy="15" r="8"/>')}</g>`;
    case 4:
      return `<path ${f} d="M50 20C54 39 61 46 80 50C61 54 54 61 50 80C46 61 39 54 20 50C39 46 46 39 50 20Z"/>`;
    default:
      return `<g ${f}>${rot4('<ellipse cx="74" cy="26" rx="15" ry="7.5" transform="rotate(-45 74 26)"/>')}</g>`;
  }
}
const ART = [baseArt, largeArt, frameArt, smallArt];

export function tileSvg(t: Tile): string {
  const body = t.map((l) => ART[l.c](l.m, (l.c ? FIGURE : BASE)[l.v])).join("");
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`)}`;
}

/* ---------- Opisi za besedilo in bralnike zaslona ---------- */
type Gender = "m" | "f" | "mp" | "fp";
const NAMES: Array<Array<[string, Gender]>> = [
  [
    ["podlaga", "f"],
    ["šahovnica", "f"],
    ["klepsidra", "f"],
    ["okvir", "m"],
    ["proge", "fp"],
  ],
  [
    ["osmerokotnik", "m"],
    ["štirilist", "m"],
    ["zvezda", "f"],
    ["križ", "m"],
    ["rozeta", "f"],
    ["cvet", "m"],
  ],
  [
    ["obroč", "m"],
    ["osmerokotna obroba", "f"],
    ["vogali", "mp"],
    ["dvojni kvadrat", "m"],
    ["romb", "m"],
    ["mreža", "f"],
  ],
  [
    ["cvetka", "f"],
    ["rombi", "mp"],
    ["križec", "m"],
    ["pike", "fp"],
    ["iskra", "f"],
    ["listi", "mp"],
  ],
];
const BLUE = { m: "moder", f: "modra", mp: "modri", fp: "modre" };
const pre = (p: string) => ({ m: p + BLUE.m, f: p + BLUE.f, mp: p + BLUE.mp, fp: p + BLUE.fp });
const BASE_COLORS = [
  pre("bledo "),
  pre("nebesno "),
  { m: "peščen", f: "peščena", mp: "peščeni", fp: "peščene" },
];
const FIGURE_COLORS = [
  BLUE,
  pre("temno "),
  { m: "zlat", f: "zlata", mp: "zlati", fp: "zlate" },
  { m: "bel", f: "bela", mp: "beli", fp: "bele" },
  pre("svetlo "),
];

export function layerName(l: Layer): string {
  const [name, gender] = NAMES[l.c][l.m];
  return `${(l.c ? FIGURE_COLORS : BASE_COLORS)[l.v][gender]} ${name}`;
}
export const tileName = (t: Tile) => t.map(layerName).join(", ");

/** »1 povezava«, »2 povezavi«, »3 povezave«, »5 povezav«. */
export function linksLabel(n: number) {
  const k = n % 100;
  return `${n} ${k === 1 ? "povezava" : k === 2 ? "povezavi" : k === 3 || k === 4 ? "povezave" : "povezav"}`;
}
