// Advent calendar layout and door → real daily puzzle mapping (prototype v4).
export const ADVENT_ROWS = [[24], [7, 15], [3, 19, 11], [9, 22], [1, 13, 5], [17, 2, 20, 8], [12, 6, 23, 10], [4, 18, 14, 21, 16]];

// Ekstra uganka okenca: dodatna igra (ni med dnevnimi petimi), uganka tistega datuma.
export type AdventGame = "kraljice" | "puscice" | "sudoku";
export const ADVENT_GAMES: { key: AdventGame; name: string; color: string; text: string }[] = [
  { key: "kraljice", name: "Kraljice", color: "#B3261E", text: "Postavi kraljice: ena v vsaki vrstici, stolpcu in barvnem polju." },
  { key: "puscice", name: "Puščice", color: "#1E5B3E", text: "Spelji vse puščice z mreže v pravem vrstnem redu." },
  { key: "sudoku", name: "Sudoku", color: "#B8892B", text: "Izpolni mrežo s števkami brez ponavljanja." },
];
export const adventGame = (d: number) => ADVENT_GAMES[(d - 1) % 3];
export const adventDate = (d: number, year = 2026) => `${year}-12-${String(d).padStart(2, "0")}`;

const KEY = "t5_advent";
/** Okrasek zasije šele, ko je ekstra uganka tistega dne rešena (stanje iz shranjenih rezultatov iger). */
export function isAdventSolved(d: number, year = 2026): boolean {
  const date = adventDate(d, year), g = adventGame(d).key;
  const keys = g === "sudoku" ? [`t5:sudoku6:${date}`, `t5:sudoku9:${date}`] : [`t5:${g}:${date}`];
  try {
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
