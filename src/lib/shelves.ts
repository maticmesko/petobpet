// Uredniške police (zbirke) in imena ugank. Brskalniško varno.
import { isExtraKey } from "@/lib/extra/games";
import { getPuzzleDate } from "@/lib/time";

export const SHELF_GAMES = [
  "povezave",
  "casovnica",
  "vijuga",
  "odmev",
  "planinka",
  "flux",
  "sudoku",
  "puscice",
  "kraljice",
  "mozaik",
  "sestavljanka",
  "nit",
  "stopnice",
  "lestvica",
  "cvetober",
  "mini",
  "midi",
  "skandi",
] as const;
export type ShelfGame = (typeof SHELF_GAMES)[number];

export const SHELF_GAME_NAMES: Record<ShelfGame, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  odmev: "Odmev",
  planinka: "Planinka",
  flux: "Preklop",
  sudoku: "Sudoku",
  puscice: "Puščice",
  kraljice: "Kraljice",
  mozaik: "Mozaik",
  sestavljanka: "Sestavljanka",
  nit: "Rdeča nit",
  stopnice: "Stopnice",
  lestvica: "Lestvica",
  cvetober: "Cvetober",
  mini: "Mini",
  midi: "Midi",
  skandi: "Skandinavka",
};

/** Samodejno generirane igre: obstajajo za vsak dan. */
export const GENERATED_GAMES: ShelfGame[] = [
  "sudoku",
  "puscice",
  "kraljice",
  "mozaik",
  "sestavljanka",
];

export type ShelfItem = { game: ShelfGame; date: string };
export type Collection = {
  id: string;
  shelf: string;
  kicker: string;
  title: string;
  enabled: boolean;
  items: ShelfItem[];
};
export type ShelvesConfig = {
  /** Ročno vpisana imena: ključ `${game}:${date}`. */
  titles: Record<string, string>;
  collections: Collection[];
};

export const EMPTY_SHELVES: ShelvesConfig = { titles: {}, collections: [] };

export function mergeShelves(v: unknown): ShelvesConfig {
  const o = (v && typeof v === "object" ? v : {}) as Partial<ShelvesConfig>;
  const titles: Record<string, string> = {};
  for (const [k, t] of Object.entries(o.titles ?? {}))
    if (typeof t === "string" && t.trim()) titles[k] = t.trim().slice(0, 80);
  const collections = (Array.isArray(o.collections) ? o.collections : [])
    .filter((c) => c && typeof c.id === "string")
    .map((c) => ({
      id: c.id,
      shelf: String(c.shelf ?? "").slice(0, 60),
      kicker: String(c.kicker ?? "").slice(0, 40),
      title: String(c.title ?? "").slice(0, 80),
      enabled: c.enabled !== false,
      items: (Array.isArray(c.items) ? c.items : []).filter(
        (i) =>
          i &&
          (SHELF_GAMES as readonly string[]).includes(i.game) &&
          /^\d{4}-\d{2}-\d{2}$/.test(i.date),
      ),
    }));
  return { titles, collections };
}

/* ---------- Samodejna imena za igre brez uredniškega naslova ---------- */
/** Celi, slovnično preverjeni naslovi (brez naključnega sestavljanja pridevnika in samostalnika). */
const TITLES: Record<string, string[]> = {
  sudoku: [
    "Tiha mreža",
    "Skrita šestica",
    "Jutranja devetica",
    "Zlata diagonala",
    "Mirna vrsta",
    "Zvita zanka",
    "Dvojna simetrija",
    "Prva kocka",
    "Lovska sled",
    "Kraljevska past",
    "Stopnice števil",
    "Zadnja izbira",
    "Jasen začetek",
    "Skrivni stolpec",
    "Ravna črta",
    "Devet poti",
  ],
  puscice: [
    "Spirala senc",
    "Vozel v kotu",
    "Gost prehod",
    "Severna pot",
    "Južna struga",
    "Labirint ulic",
    "Mirna reka",
    "Divja soteska",
    "Ozka sled",
    "Prepletena smer",
    "Tiha voda",
    "Zanka na zanki",
    "Vetrovnica",
    "Križišče puščic",
    "Odprta vrata",
    "Zadnji izhod",
  ],
  kraljice: [
    "Dvorna spletka",
    "Prepletene krone",
    "Kraljičin branik",
    "Prazni vogali",
    "Tihi ples",
    "Zlati vrt",
    "Barvni grad",
    "Skrivni sprevod",
    "Stari dvor",
    "Novi prestol",
    "Tesni pakt",
    "Mirni mozaik",
    "Šest kron",
    "Kraljevski sprehod",
    "Grajsko dvorišče",
    "Barvne sobane",
  ],
  mozaik: [
    "Modro dvorišče",
    "Stari tlakovec",
    "Zlati vzorec",
    "Lizbonsko jutro",
    "Dvanajst zvezd",
    "Tiha rozeta",
    "Beli križ",
    "Vrt iz gline",
    "Morska mreža",
    "Peščena klepsidra",
    "Kamniti cvet",
    "Nočna stena",
    "Tla v kuhinji",
    "Osem kotov",
    "Glazura",
    "Drobni listi",
  ],
  flux: [
    "Trije koti",
    "Simetrični blisk",
    "Zadnja luč",
    "Tiha šahovnica",
    "Hitri preklop",
    "Ostri val",
    "Mehki utrip",
    "Nočni vzorec",
    "Jutranji križ",
    "Dvojni kvadrat",
    "Prvi odsev",
    "Svetli žarek",
  ],
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function autoTitle(game: string, date: string): string | null {
  const list = TITLES[game];
  if (!list) return null;
  return list[hash(`${game}:${date}`) % list.length];
}

export function puzzleTitle(
  cfg: ShelvesConfig | undefined,
  game: string,
  date: string,
  archiveTitle?: string,
) {
  return (
    cfg?.titles[`${game}:${date}`] ||
    archiveTitle ||
    autoTitle(game, date) ||
    SHELF_GAME_NAMES[game as ShelfGame] ||
    game
  );
}

/** Datum iz ?d= (samo pretekli dnevi), sicer današnja izdaja. Klic samo v brskalniku. */
export function dayFromUrl(): string {
  const today = getPuzzleDate();
  try {
    const d = new URLSearchParams(window.location.search).get("d");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today) return d;
  } catch {
    /* optional */
  }
  return today;
}

export function shelfItemLink(i: ShelfItem): {
  to: string;
  params?: Record<string, string>;
  search: { d: string };
} {
  if (i.game === "mini" || i.game === "midi" || i.game === "skandi")
    return { to: "/igra/krizanka/$variant", params: { variant: i.game }, search: { d: i.date } };
  if (isExtraKey(i.game)) return { to: `/igra/${i.game}`, search: { d: i.date } };
  return { to: "/igra/$game", params: { game: i.game }, search: { d: i.date } };
}

export function solvedLocally(i: ShelfItem): boolean {
  try {
    const keys =
      i.game === "sudoku"
        ? [`t5:sudoku6:${i.date}`, `t5:sudoku9:${i.date}`]
        : [`t5:${i.game}:${i.date}`];
    return keys.some((k) => {
      const r = localStorage.getItem(k);
      return !!r && typeof JSON.parse(r)?.end === "number";
    });
  } catch {
    return false;
  }
}
