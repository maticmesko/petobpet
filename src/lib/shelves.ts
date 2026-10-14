// Uredniške police (zbirke) in imena ugank. Brskalniško varno.
import { getPuzzleDate } from "@/lib/time";

export const SHELF_GAMES = [
  "povezave", "casovnica", "vijuga", "odmev", "planinka", "flux",
  "sudoku", "puscice", "kraljice", "mini", "midi", "skandi",
] as const;
export type ShelfGame = (typeof SHELF_GAMES)[number];

export const SHELF_GAME_NAMES: Record<ShelfGame, string> = {
  povezave: "Povezave", casovnica: "Časovnica", vijuga: "Vijuga", odmev: "Odmev",
  planinka: "Planinka", flux: "Preklop", sudoku: "Sudoku", puscice: "Puščice",
  kraljice: "Kraljice", mini: "Mini", midi: "Midi", skandi: "Skandinavka",
};

/** Samodejno generirane igre: obstajajo za vsak dan. */
export const GENERATED_GAMES: ShelfGame[] = ["sudoku", "puscice", "kraljice"];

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
  for (const [k, t] of Object.entries(o.titles ?? {})) if (typeof t === "string" && t.trim()) titles[k] = t.trim().slice(0, 80);
  const collections = (Array.isArray(o.collections) ? o.collections : [])
    .filter((c) => c && typeof c.id === "string")
    .map((c) => ({
      id: c.id,
      shelf: String(c.shelf ?? "").slice(0, 60),
      kicker: String(c.kicker ?? "").slice(0, 40),
      title: String(c.title ?? "").slice(0, 80),
      enabled: c.enabled !== false,
      items: (Array.isArray(c.items) ? c.items : []).filter(
        (i) => i && (SHELF_GAMES as readonly string[]).includes(i.game) && /^\d{4}-\d{2}-\d{2}$/.test(i.date),
      ),
    }));
  return { titles, collections };
}

/* ---------- Samodejna imena za igre brez uredniškega naslova ---------- */
const WORDS: Record<string, [string[], string[]]> = {
  sudoku: [
    ["Kraljevska", "Tiha", "Dvojna", "Jutranja", "Nedeljska", "Skrita", "Zlata", "Mirna", "Lovska", "Zvita", "Prva", "Zadnja"],
    ["šestica", "devetica", "diagonala", "vrsta", "mreža", "zanka", "simetrija", "kocka", "stopnica", "sled", "past", "izbira"],
  ],
  puscice: [
    ["Spirala", "Vozel", "Severni", "Južni", "Labirint", "Zanka", "Mirna", "Divja", "Ozka", "Gosta", "Prepletena", "Tiha"],
    ["senc", "v kotu", "prehod", "pot", "reka", "struga", "voda", "ulica", "soteska", "sled", "past", "smer"],
  ],
  kraljice: [
    ["Dvorna", "Prepletene", "Kraljičin", "Prazni", "Tihi", "Zlati", "Barvni", "Skrivni", "Stari", "Novi", "Tesni", "Mirni"],
    ["spletka", "krone", "branik", "vogali", "ples", "vrt", "grad", "sprevod", "dvor", "prestol", "pakt", "mozaik"],
  ],
  flux: [
    ["Trije", "Simetrični", "Zadnja", "Tiha", "Hitri", "Ostri", "Mehki", "Nočni", "Jutranji", "Dvojni", "Prvi", "Svetli"],
    ["koti", "blisk", "luč", "šahovnica", "preklop", "val", "utrip", "vzorec", "križ", "kvadrat", "odsev", "žarek"],
  ],
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function autoTitle(game: string, date: string): string | null {
  const w = WORDS[game];
  if (!w) return null;
  const h = hash(`${game}:${date}`);
  const [a, b] = w;
  return `${a[h % a.length]} ${b[(h >>> 8) % b.length]}`;
}

export function puzzleTitle(cfg: ShelvesConfig | undefined, game: string, date: string, archiveTitle?: string) {
  return cfg?.titles[`${game}:${date}`] || archiveTitle || autoTitle(game, date) || SHELF_GAME_NAMES[game as ShelfGame] || game;
}

/** Datum iz ?d= (samo pretekli dnevi), sicer današnja izdaja. Klic samo v brskalniku. */
export function dayFromUrl(): string {
  const today = getPuzzleDate();
  try {
    const d = new URLSearchParams(window.location.search).get("d");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today) return d;
  } catch { /* optional */ }
  return today;
}

export function shelfItemLink(i: ShelfItem): { to: string; params?: Record<string, string>; search: { d: string } } {
  if (i.game === "mini" || i.game === "midi" || i.game === "skandi") return { to: "/igra/krizanka/$variant", params: { variant: i.game }, search: { d: i.date } };
  if (i.game === "sudoku" || i.game === "puscice" || i.game === "kraljice") return { to: `/igra/${i.game}`, search: { d: i.date } };
  return { to: "/igra/$game", params: { game: i.game }, search: { d: i.date } };
}

export function solvedLocally(i: ShelfItem): boolean {
  try {
    const keys = i.game === "sudoku" ? [`t5:sudoku6:${i.date}`, `t5:sudoku9:${i.date}`] : [`t5:${i.game}:${i.date}`];
    return keys.some((k) => { const r = localStorage.getItem(k); return !!r && typeof JSON.parse(r)?.end === "number"; });
  } catch { return false; }
}
