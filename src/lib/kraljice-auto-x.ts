import type { KraljicePuzzle } from "./kraljice";

/** Derived marks never overwrite player marks, so removing a queen restores cells. */
export function autoExcluded(puzzle: KraljicePuzzle, marks: readonly number[]): Set<number> {
  const out = new Set<number>();
  const n = puzzle.size;
  marks.forEach((v, q) => {
    if (v !== 2) return;
    const qr = Math.floor(q / n),
      qc = q % n;
    marks.forEach((mark, i) => {
      if (mark !== 0) return;
      const r = Math.floor(i / n),
        c = i % n;
      if (
        r === qr ||
        c === qc ||
        puzzle.regions[i] === puzzle.regions[q] ||
        (Math.abs(r - qr) <= 1 && Math.abs(c - qc) <= 1)
      )
        out.add(i);
    });
  });
  return out;
}
