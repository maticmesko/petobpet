// Advent calendar layout and door → real daily puzzle mapping (prototype v4).
export const ADVENT_ROWS = [[24], [7, 15], [3, 19, 11], [9, 22], [1, 13, 5], [17, 2, 20, 8], [12, 6, 23, 10], [4, 18, 14, 21, 16]];

// Ekstra uganka okenca: dodatna igra (ni med dnevnimi petimi), uganka tistega datuma.
export type AdventGame = "kraljice" | "puscice" | "sudoku" | "povezave" | "casovnica" | "vijuga" | "planinka" | "flux";
export const GENERATED_ADVENT: AdventGame[] = ["kraljice", "puscice", "sudoku"];
export const ADVENT_GAMES: { key: AdventGame; name: string; color: string; text: string }[] = [
  { key: "kraljice", name: "Kraljice", color: "#B3261E", text: "Postavi kraljice: ena v vsaki vrstici, stolpcu in barvnem polju." },
  { key: "puscice", name: "Puščice", color: "#1E5B3E", text: "Spelji vse puščice z mreže v pravem vrstnem redu." },
  { key: "sudoku", name: "Sudoku", color: "#B8892B", text: "Izpolni mrežo s števkami brez ponavljanja." },
];
export const ADVENT_EXTRA: { key: AdventGame; name: string; color: string; text: string }[] = [
  { key: "povezave", name: "Povezave", color: "#B3261E", text: "Poišči štiri skupine po štiri besede." },
  { key: "casovnica", name: "Časovnica", color: "#1E5B3E", text: "Razvrsti dogodke po vrsti." },
  { key: "vijuga", name: "Vijuga", color: "#B8892B", text: "Poveži črke v skrite besede." },
  { key: "planinka", name: "Planinka", color: "#1E5B3E", text: "Spelji pot čez vsa polja." },
  { key: "flux", name: "Preklop", color: "#B3261E", text: "Prižgi vsa polja." },
];
export const ALL_ADVENT_GAMES = [...ADVENT_GAMES, ...ADVENT_EXTRA];
export type AdventSlots = Record<string, { game: string; date: string | null }>;
let slots: AdventSlots = {};
/** Admin-chosen bonus per day (from promo config); falls back to the default rotation. */
export function setAdventSlots(s: AdventSlots | undefined) { slots = s ?? {}; }
export const adventGame = (d: number) => {
  const k = slots[String(d)]?.game;
  return ALL_ADVENT_GAMES.find((g) => g.key === k) ?? ADVENT_GAMES[(d - 1) % 3];
};
/** Puzzle date that the door loads (admin can point to any prepared puzzle). */
export const adventPuzzleDate = (d: number, year = 2026) => slots[String(d)]?.date || adventDate(d, year);
export const adventDate = (d: number, year = 2026) => `${year}-12-${String(d).padStart(2, "0")}`;

const KEY = "t5_advent";
/** Okrasek zasije šele, ko je ekstra uganka tistega dne rešena (stanje iz shranjenih rezultatov iger). */
export function isAdventSolved(d: number, year = 2026): boolean {
  const date = adventPuzzleDate(d, year), g = adventGame(d).key;
  const keys = g === "sudoku" ? [`t5:sudoku6:${date}`, `t5:sudoku9:${date}`] : [`t5:${g}:${date}`];
  try {
    if (localStorage.getItem("t5_advent_debug_solved")?.split(",").includes(String(d))) return true;
    if (!GENERATED_ADVENT.includes(g)) {
      const st = JSON.parse(localStorage.getItem("t5:archiveDone") || "{}") as Record<string, string[]>;
      return (st[date] ?? []).includes(g);
    }
    return keys.some((k) => { const raw = localStorage.getItem(k); if (!raw) return false; const v = JSON.parse(raw); return typeof v?.end === "number"; });
  } catch { return false; }
}
export function readAdventSolved(year = 2026): number[] {
  return Array.from({ length: 24 }, (_, i) => i + 1).filter((d) => isAdventSolved(d, year));
}
export function readAdventOpened(): number[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
export function markAdventOpened(d: number) {
  const s = new Set(readAdventOpened()); s.add(d);
  localStorage.setItem(KEY, JSON.stringify([...s]));
}
const WD = ["Nedelja", "Ponedeljek", "Torek", "Sreda", "Četrtek", "Petek", "Sobota"];
export const adventWeekday = (d: number, year = 2026) => WD[new Date(Date.UTC(year, 11, d)).getUTCDay()];
export function daysToXmasLabel(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const n = Math.round((Date.UTC(y, 11, 24) - Date.UTC(y, m - 1, d)) / 864e5);
  if (n === 0) return "Sveti večer";
  if (n < 0) return "Vesele praznike";
  return `Še ${n} ${n === 1 ? "dan" : n === 2 ? "dneva" : n < 5 ? "dnevi" : "dni"} do božiča`;
}
