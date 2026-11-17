// Advent calendar layout and door → real daily puzzle mapping (prototype v4).
export const ADVENT_ROWS = [[24], [7, 15], [3, 19, 11], [9, 22], [1, 13, 5], [17, 2, 20, 8], [12, 6, 23, 10], [4, 18, 14, 21, 16]];

export type AdventGame = "povezave" | "casovnica" | "vijuga" | "odmev" | "mini";
export const ADVENT_GAMES: { key: AdventGame; name: string; color: string; text: string }[] = [
  { key: "povezave", name: "Povezave", color: "var(--povezave)", text: "Štiri skupine po štiri. Uganka tega dne." },
  { key: "casovnica", name: "Časovnica", color: "var(--casovnica)", text: "Razvrsti dogodke od najstarejšega do najnovejšega." },
  { key: "vijuga", name: "Vijuga", color: "var(--vijuga)", text: "Poišči skrite besede v mreži črk." },
  { key: "odmev", name: "Odmev", color: "var(--odmev)", text: "Prepoznaj pesem po kratkem odlomku." },
  { key: "mini", name: "Mini križanka", color: "#B3261E", text: "Križanka 5 × 5." },
];
export const adventGame = (d: number) => ADVENT_GAMES[(d + 3) % 5];
export const adventDate = (d: number, year = 2026) => `${year}-12-${String(d).padStart(2, "0")}`;

const KEY = "t5_advent";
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
