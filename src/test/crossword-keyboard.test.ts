import { describe, expect, it } from "vitest";
import { KEY_ROWS, crossingEntry, missingLetters, prepare } from "@/lib/crossword/engine";
import type { CrosswordPuzzle } from "@/lib/crossword/types";

const ABECEDA = "ABCČDEFGHIJKLMNOPQRSŠTUVWXYZŽ".split("");

// Izmišljena mini mreža 3×3 za preizkus (ni prava uganka).
const puzzle: CrosswordPuzzle = {
  id: "test",
  type: "numbered",
  title: "Preizkus",
  rows: 3,
  cols: 3,
  pattern: ["...", ".#.", "..."],
  solution: ["MAJ", "A#E", "ĆAT"],
  entries: [
    { num: 1, dir: "H", r: 0, c: 0, len: 3, clue: "a" },
    { num: 1, dir: "V", r: 0, c: 0, len: 3, clue: "b" },
    { num: 2, dir: "V", r: 0, c: 2, len: 3, clue: "c" },
    { num: 3, dir: "H", r: 2, c: 0, len: 3, clue: "d" },
  ],
} as CrosswordPuzzle;

describe("tipkovnica križank", () => {
  it("ima slovensko abecedo in Q, W, X, Y, vsako črko enkrat", () => {
    const keys = KEY_ROWS.flat();
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...ABECEDA].sort());
  });

  it("ima razporeditev kot na telefonu: 11, 11 in 7 črk", () => {
    expect(KEY_ROWS.map((r) => r.length)).toEqual([11, 11, 7]);
    expect(KEY_ROWS[0].at(-1)).toBe("Š");
    expect(KEY_ROWS[1].slice(-2)).toEqual(["Č", "Ž"]);
  });

  it("doda črko, ki je rešitev potrebuje, a je na tipkovnici ni", () => {
    expect(missingLetters(prepare(puzzle))).toEqual(["Ć"]);
  });

  it("tipka za smer preskoči na križajoče geslo, če obstaja", () => {
    const g = prepare(puzzle);
    // 1 vodoravno, prvo polje → 1 navpično
    expect(crossingEntry(g, 0, 0)).toBe(1);
    // 1 vodoravno, zadnje polje → 2 navpično
    expect(crossingEntry(g, 0, 2)).toBe(2);
    // 1 navpično, srednje polje (ob črnem polju) — ni vodoravnega gesla
    expect(crossingEntry(g, 1, 1)).toBeUndefined();
  });
});
