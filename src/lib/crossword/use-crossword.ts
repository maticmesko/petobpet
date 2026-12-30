import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cellKey,
  crossingEntry,
  emptyGrid,
  loadProgress,
  loadResult,
  prepare,
  saveProgress,
  saveResult,
  type CrosswordResult,
  type PreparedCrossword,
} from "./engine";
import type { CrosswordPuzzle, PreparedEntry } from "./types";

export interface CrosswordState {
  g: PreparedCrossword;
  grid: string[][];
  cur: PreparedEntry | null;
  pos: number;
  hintsLeft: number;
  hintsUsed: number;
  done: boolean;
  /** Rezultat je že shranjen — plošča je le še za ogled. */
  locked: boolean;
  lockedResult: CrosswordResult | null;
  showWrong: boolean;
  filledCount: number;
  totalCount: number;
  elapsedMs: number;
  isCellActive: (r: number, c: number) => boolean;
  isCellInWord: (r: number, c: number) => boolean;
  isCellWrong: (r: number, c: number) => boolean;
  goto: (entryIndex: number, pos?: number) => void;
  pickCell: (r: number, c: number) => void;
  typeLetter: (ch: string) => void;
  backspace: () => void;
  useHint: () => void;
  stepWord: (dir: 1 | -1) => void;
  /** Zamenjaj smer v trenutnem polju (vodoravno ↔ navpično). */
  toggleDir: () => void;
  /** V trenutnem polju se križata dve gesli. */
  canToggleDir: boolean;
  dismissWrong: () => void;
}

export function useCrossword(
  puzzle: CrosswordPuzzle,
  opts: { hints: number; onSolved?: (info: { elapsedMs: number; hintsUsed: number }) => void },
): CrosswordState {
  const g = useMemo(() => prepare(puzzle), [puzzle]);
  const total = useMemo(
    () => g.pat.reduce((n, row) => n + row.filter((ch) => ch !== "#").length, 0),
    [g],
  );

  const [grid, setGrid] = useState<string[][]>(() => emptyGrid(g.rows, g.cols));
  const [curIdx, setCurIdx] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [done, setDone] = useState(false);
  const [showWrong, setShowWrong] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const [lockedResult, setLockedResult] = useState<CrosswordResult | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const solvedRef = useRef(false);

  // Napredek (ali zaklenjen rezultat) naložimo po hidraciji — brez SSR neujemanja.
  useEffect(() => {
    const prev = loadResult(puzzle.id);
    if (prev) {
      solvedRef.current = true;
      setLockedResult(prev);
      setGrid(g.sol.map((row, r) => row.map((ch, c) => (g.pat[r][c] === "#" ? "" : ch))));
      setDone(true);
      setElapsedMs(prev.totalMs);
      return;
    }
    const saved = loadProgress(puzzle.id, g.rows, g.cols);
    if (saved) setGrid(saved);
  }, [puzzle.id, g]);

  useEffect(() => {
    if (lockedResult) return;
    saveProgress(puzzle.id, grid);
  }, [grid, puzzle.id, lockedResult]);

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setElapsedMs(Date.now() - startedAt), 1000);
    return () => clearInterval(id);
  }, [done, startedAt]);

  const cur = curIdx === null ? null : g.entries[curIdx];

  const filledCount = useMemo(
    () =>
      g.pat.reduce(
        (n, row, r) => n + row.filter((ch, c) => ch !== "#" && !!grid[r]?.[c]).length,
        0,
      ),
    [g, grid],
  );

  const check = useCallback(
    (next: string[][]) => {
      const allFilled = g.entries.every((e) => e.cells.every(([r, c]) => next[r][c]));
      if (!allFilled) return false;
      const allRight = g.entries.every((e) =>
        e.cells.every(([r, c]) => next[r][c] === g.sol[r][c]),
      );
      if (allRight) {
        setDone(true);
        setShowWrong(false);
        setCurIdx(null);
        if (!solvedRef.current) {
          solvedRef.current = true;
          const totalMs = Date.now() - startedAt;
          saveResult(g.puzzle.id, { totalMs, hintsUsed, gaveUp: false, at: Date.now() });
          opts.onSolved?.({ elapsedMs: totalMs, hintsUsed });
        }
      } else {
        setShowWrong(true);
      }
      return true;
    },
    [g, hintsUsed, opts, startedAt],
  );

  const goto = useCallback(
    (entryIndex: number, at = 0) => {
      setCurIdx(entryIndex);
      setPos(Math.max(0, Math.min(g.entries[entryIndex].len - 1, at)));
    },
    [g],
  );

  const stepWord = useCallback(
    (dir: 1 | -1) => {
      const n = g.order.length;
      const currentOrder = cur ? g.order.findIndex((e) => e.i === cur.i) : -1;
      const nextOrder = currentOrder < 0 ? (dir === 1 ? 0 : n - 1) : (currentOrder + dir + n) % n;
      goto(g.order[nextOrder].i, 0);
    },
    [cur, g, goto],
  );

  const pickCell = useCallback(
    (r: number, c: number) => {
      const a = g.at[cellKey(r, c)];
      if (!a) return;
      const on = cur?.cells.some(([rr, cc]) => rr === r && cc === c);
      const dir =
        on && cur?.dir === "H" && a.V !== undefined
          ? "V"
          : on && cur?.dir === "V" && a.H !== undefined
            ? "H"
            : a.H !== undefined
              ? "H"
              : "V";
      const idx = a[dir]!;
      const e = g.entries[idx];
      goto(
        idx,
        e.cells.findIndex(([rr, cc]) => rr === r && cc === c),
      );
    },
    [cur, g, goto],
  );

  const crossIdx = cur ? crossingEntry(g, cur.i, pos) : undefined;
  const toggleDir = useCallback(() => {
    if (!cur || crossIdx === undefined) return;
    const [r, c] = cur.cells[pos];
    const e = g.entries[crossIdx];
    goto(
      crossIdx,
      e.cells.findIndex(([rr, cc]) => rr === r && cc === c),
    );
  }, [cur, crossIdx, pos, g, goto]);

  const typeLetter = useCallback(
    (ch: string) => {
      if (done) return;
      if (!cur) {
        stepWord(1);
        return;
      }
      const [r, c] = cur.cells[pos];
      const next = grid.map((row) => row.slice());
      next[r][c] = ch;
      setGrid(next);
      if (pos < cur.len - 1) setPos(pos + 1);
      if (showWrong) {
        const allRight = g.entries.every((e) =>
          e.cells.every(([rr, cc]) => next[rr][cc] === g.sol[rr][cc]),
        );
        if (allRight) check(next);
        return;
      }
      if (check(next)) return;
      if (cur.cells.every(([rr, cc]) => next[rr][cc])) {
        setTimeout(() => stepWord(1), 380);
      }
    },
    [check, cur, done, g, grid, pos, showWrong, stepWord],
  );

  const backspace = useCallback(() => {
    if (!cur || done) return;
    let p = pos;
    let [r, c] = cur.cells[p];
    if (!grid[r][c] && p > 0) {
      p -= 1;
      [r, c] = cur.cells[p];
      setPos(p);
    }
    const next = grid.map((row) => row.slice());
    next[r][c] = "";
    setGrid(next);
  }, [cur, done, grid, pos]);

  const useHint = useCallback(() => {
    if (!cur || done) return;
    // Namig izhaja iz TRENUTNEGA stanja: pomaga pri prvem praznem ali napačnem
    // polju trenutne besede in ne povozi tistega, kar je igralec že pravilno vpisal.
    let hp = pos;
    const wrongOrEmpty = (i: number) => {
      const [rr, cc] = cur.cells[i];
      return grid[rr][cc] !== g.sol[rr][cc];
    };
    if (!wrongOrEmpty(hp)) {
      const found = cur.cells.findIndex((_, i) => wrongOrEmpty(i));
      if (found >= 0) hp = found;
    }
    const [r, c] = cur.cells[hp];
    const next = grid.map((row) => row.slice());
    next[r][c] = g.sol[r][c];
    setGrid(next);
    setHintsUsed((h) => h + 1);
    if (hp < cur.len - 1) setPos(hp + 1);
    else setPos(hp);
    check(next);
  }, [check, cur, done, g, grid, pos]);

  return {
    g,
    grid,
    cur,
    pos,
    hintsLeft: Number.POSITIVE_INFINITY,
    hintsUsed,
    done,
    locked: !!lockedResult,
    lockedResult,
    showWrong,
    filledCount,
    totalCount: total,
    elapsedMs,
    isCellActive: (r, c) => !!cur && cur.cells[pos][0] === r && cur.cells[pos][1] === c,
    isCellInWord: (r, c) => !!cur?.cells.some(([rr, cc]) => rr === r && cc === c),
    isCellWrong: (r, c) =>
      showWrong && !!grid[r]?.[c] && grid[r][c] !== g.sol[r][c] && g.pat[r][c] !== "#",
    goto,
    pickCell,
    typeLetter,
    backspace,
    useHint,
    stepWord,
    toggleDir,
    canToggleDir: crossIdx !== undefined && !done,
    dismissWrong: () => setShowWrong(false),
  };
}
