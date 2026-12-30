import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ShellHint, ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { GameActionBar } from "@/components/GameActionBar";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import { useGameProgress, useProgressAutosave } from "@/lib/game-progress";
import { markStreakAction } from "@/lib/streak-client";
import { Button } from "@/components/ui/button";
import { useBoardCell } from "@/lib/use-board-scale";

type PairCell = [number, number];
interface WordDef {
  word: string;
  path: PairCell[];
}

/** Nežni pasteli za najdene besede (ozadje polj) in malo močnejši ton za črto pod njimi. */
const WORD_COLORS = [
  { bg: "#cfe8d8", line: "#7fbf98" }, // meta
  { bg: "#f6d9c4", line: "#e3a47a" }, // marelica
  { bg: "#d4e2f4", line: "#8fb0dc" }, // nebo
  { bg: "#e7d6ef", line: "#bb94cf" }, // sivka
  { bg: "#f5d3d9", line: "#e0939f" }, // roža
  { bg: "#f3e8b8", line: "#d6c06a" }, // limona
  { bg: "#cdeae8", line: "#7cc3bd" }, // morje
  { bg: "#e9dcc8", line: "#c4a47c" }, // pesek
  { bg: "#dcdcf3", line: "#a0a0d8" }, // perivinkel
];

/** Vijuga — drag through adjacent (incl. diagonal) letters to spell words. */
export function VijugaGame({
  game,
  grid,
  words,
  theme,
  onSubmit,
}: {
  game: GameMeta;
  grid: string[];
  words: WordDef[];
  theme: string;
  onSubmit: (r: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }) => Promise<ResultInfo>;
}) {
  // Support both flat char arrays (["M","O",...]) and row-string arrays (["MORJE","POLJE",...]).
  const isRowStrings = grid.length > 0 && grid.some((s) => (s ?? "").length > 1);
  const ROWS = isRowStrings ? grid.length : Math.round(Math.sqrt(grid.length));
  const COLS = isRowStrings ? (grid[0]?.length ?? ROWS) : ROWS;
  const flat = useMemo(
    () =>
      isRowStrings
        ? grid.flatMap((r) => r.toUpperCase().split(""))
        : grid.map((c) => (c ?? "").toUpperCase()),
    [grid, isRowStrings],
  );
  const SIZE = ROWS * COLS;

  interface Saved {
    found: number[];
    revealCounts: Record<number, number>;
    hintsUsed: number;
    penaltyMs: number;
    mistakes: number;
    elapsedMs?: number;
  }
  const progress = useGameProgress<Saved>();
  const saved = progress.initial;

  const clock = useActiveClock(saved?.elapsedMs ?? 0);
  const once = useOnceGuard();
  const [penaltyMs, setPenalty] = useState(saved?.penaltyMs ?? 0);
  const [hintsUsed, setHints] = useState(saved?.hintsUsed ?? 0);
  const [mistakes, setMistakes] = useState(saved?.mistakes ?? 0);
  const [found, setFound] = useState<number[]>(saved?.found ?? []); // indices into words
  const [drag, setDrag] = useState<number[]>([]); // path of flat cell indices
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [revealCounts, setRevealCounts] = useState<Record<number, number>>(
    saved?.revealCounts ?? {},
  );
  const [gameOver, setGameOver] = useState(false);
  const completion = useCompletion(game);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    gameOver ? null : { found, revealCounts, hintsUsed, penaltyMs, mistakes },
    clock.elapsed,
  );

  // words with flat-cell paths, cached
  const wordsFlat = useMemo(
    () =>
      words.map((w) => ({
        word: w.word.toUpperCase(),
        cells: w.path.map(([r, c]) => r * COLS + c),
      })),
    [words, COLS],
  );

  const foundCells = useMemo(() => {
    const m = new Map<number, number>(); // cell → word index
    for (const wi of found) for (const c of wordsFlat[wi].cells) m.set(c, wi);
    return m;
  }, [found, wordsFlat]);

  const dragRef = useRef(drag);
  const foundRef = useRef(found);
  const drawingRef = useRef(false);
  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);
  useEffect(() => {
    foundRef.current = found;
  }, [found]);

  const adjacent = (a: number, b: number) => {
    const [r1, c1] = [Math.floor(a / COLS), a % COLS];
    const [r2, c2] = [Math.floor(b / COLS), b % COLS];
    return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2)) === 1;
  };

  /** Ravna črta (vodoravno, navpično ali diagonalno) med dvema poljema. */
  const lineBetween = (a: number, b: number): number[] | null => {
    const [r1, c1] = [Math.floor(a / COLS), a % COLS];
    const [r2, c2] = [Math.floor(b / COLS), b % COLS];
    const dr = r2 - r1,
      dc = c2 - c1;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    if (steps === 0) return null;
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
    const sr = Math.sign(dr),
      sc = Math.sign(dc);
    const out: number[] = [];
    for (let i = 1; i <= steps; i++) out.push((r1 + sr * i) * COLS + (c1 + sc * i));
    return out;
  };

  const extend = useCallback(
    (cell: number) => {
      if (gameOver) return;
      if (foundCells.has(cell)) return;
      const p = dragRef.current;
      if (p.length === 0) {
        setDrag([cell]);
        return;
      }
      const last = p[p.length - 1];
      if (cell === last) return;
      if (p.length >= 2 && cell === p[p.length - 2]) {
        setDrag(p.slice(0, -1));
        return;
      }
      if (p.includes(cell)) return;
      if (adjacent(last, cell)) {
        setDrag([...p, cell]);
        return;
      }
      // Prst preskoči polje (pogosto pri diagonalah) — dopolni vmesna polja.
      const seg = lineBetween(last, cell);
      if (!seg) return;
      if (seg.some((c) => p.includes(c) || foundCells.has(c))) return;
      setDrag([...p, ...seg]);
    },
    [gameOver, foundCells, COLS],
  );

  const commit = useCallback(async () => {
    const p = dragRef.current;
    if (p.length < 2) return;
    markStreakAction("vijuga");
    const str = p.map((c) => flat[c]).join("");
    const sortedDrag = [...p].sort((a, b) => a - b).join(",");
    let matchIdx = -1;
    wordsFlat.forEach((w, i) => {
      if (foundRef.current.includes(i)) return;
      if (w.word !== str) return;
      const sortedW = [...w.cells].sort((a, b) => a - b).join(",");
      if (sortedW === sortedDrag) matchIdx = i;
    });
    if (matchIdx >= 0) {
      const nextFound = [...found, matchIdx];
      setFound(nextFound);
      setFlash("ok");
      setTimeout(() => setFlash(null), 400);
      setDrag([]);
      if (nextFound.length === wordsFlat.length) {
        setGameOver(true);
        progress.clear();
        if (!once()) return;
        const r = await onSubmit({
          solved: true,
          mistakes,
          hintsUsed,
          gaveUp: false,
          durationMs: clock.freeze(),
        });
        completion.finish({ ...r, metric: { title: `${nextFound.length}/${wordsFlat.length}` } });
      }
    } else {
      setMistakes((m) => m + 1);
      setFlash("bad");
      setTimeout(() => setFlash(null), 400);
      setDrag([]);
    }
  }, [grid, wordsFlat, found, mistakes, hintsUsed, onSubmit]);

  const movedRef = useRef(false);
  const startPtRef = useRef<[number, number] | null>(null);

  /** Ob tapkanju: če trenutna sled sestavi iskano besedo, jo priznaj (brez napak). */
  const tapCheck = useCallback(() => {
    const p = dragRef.current;
    if (p.length < 2) return;
    const str = p.map((c) => flat[c]).join("");
    const sortedDrag = [...p].sort((a, b) => a - b).join(",");
    const hit = wordsFlat.findIndex(
      (w, i) =>
        !foundRef.current.includes(i) &&
        w.word === str &&
        [...w.cells].sort((a, b) => a - b).join(",") === sortedDrag,
    );
    if (hit >= 0) commit();
  }, [flat, wordsFlat, commit]);

  // Najbližje polje glede na koordinate na plošči — velika toleranca olajša
  // vlečenje po diagonali (prst pokriva rob polja).
  const boardRef = useRef<HTMLDivElement | null>(null);
  const cellFromPoint = (x: number, y: number): number | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const scale = rect.width / BOARD_W || 1;
    const bx = (x - rect.left) / scale;
    const by = (y - rect.top) / scale;
    const c = Math.round((bx - CELL / 2) / STEP);
    const r = Math.round((by - CELL / 2) / STEP);
    if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
    const [cx, cy] = [c * STEP + CELL / 2, r * STEP + CELL / 2];
    const dist = Math.hypot(bx - cx, by - cy);
    if (dist > CELL * 1.05) return null;
    return r * COLS + c;
  };

  /**
   * Smerno izbiranje polj: namesto "najbližjega polja pod prstom" pogledamo,
   * KAM se je prst premaknil od zadnjega polja. Kot poteze zaokrožimo na
   * najbližjo od 8 smeri, zato palec, ki med diagonalno potezo zaide na
   * sosednjo vodoravno/navpično črko, ne pokvari sledi. Novo polje dodamo šele,
   * ko prst zapusti varno cono okoli zadnjega polja.
   */
  const dirTargetFromPoint = (x: number, y: number): number | null => {
    const p = dragRef.current;
    if (p.length === 0) return cellFromPoint(x, y);
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const scale = rect.width / BOARD_W || 1;
    const bx = (x - rect.left) / scale;
    const by = (y - rect.top) / scale;
    const last = p[p.length - 1];
    const [lx, ly] = [(last % COLS) * STEP + CELL / 2, Math.floor(last / COLS) * STEP + CELL / 2];
    const dx = bx - lx,
      dy = by - ly;
    const dist = Math.hypot(dx, dy);
    // Varna cona: dokler je prst blizu središča zadnje črke, ne izbiramo naprej.
    if (dist < CELL * 0.62) return null;
    // Če je prst daleč stran (hitra poteza), se zanesemo na dejansko polje.
    if (dist > STEP * 1.6) return cellFromPoint(x, y);
    const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7;
    const [odc, odr] = [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ][oct];
    const r = Math.floor(last / COLS) + odr,
      c = (last % COLS) + odc;
    if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
    return r * COLS + c;
  };

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drawingRef.current || gameOver) return;
      if (startPtRef.current) {
        const [sx, sy] = startPtRef.current;
        if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) movedRef.current = true;
      }
      const cell = dirTargetFromPoint(e.clientX, e.clientY);
      if (cell !== null) extend(cell);
    }

    function onUp() {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      // Tap-po-tap način: sled ostane, beseda se prizna samodejno.
      if (!movedRef.current) {
        tapCheck();
        return;
      }
      commit();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [extend, commit, tapCheck, gameOver]);

  function onBoardDown(e: React.PointerEvent) {
    if (gameOver) return;
    e.preventDefault();
    try {
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    } catch {
      /* iOS */
    }
    drawingRef.current = true;
    movedRef.current = false;
    startPtRef.current = [e.clientX, e.clientY];
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell !== null) extend(cell);
  }

  async function useHint() {
    if (gameOver) return;
    // Namig nadaljuje TRENUTNO stanje: najprej beseda, ki jo igralec ravno riše,
    // nato beseda z največ že razkritimi črkami, šele nazadnje prva nenajdena.
    const candidates = wordsFlat.map((w, i) => ({ w, i })).filter(({ i }) => !found.includes(i));
    if (candidates.length === 0) return;
    const traceScore = ({ w }: { w: (typeof wordsFlat)[number] }) => {
      // Koliko začetnih polj igralčeve sledi se ujema z začetkom besede
      // (v obe smeri — igralec lahko riše z konca).
      const fwd = w.cells;
      const rev = [...w.cells].reverse();
      const match = (cells: number[]) => {
        let k = 0;
        while (k < drag.length && k < cells.length && drag[k] === cells[k]) k++;
        return k;
      };
      return Math.max(match(fwd), match(rev));
    };
    const best = candidates
      .map((c) => ({
        ...c,
        trace: traceScore(c),
        revealed: revealCounts[c.i] ?? 0,
      }))
      .sort((a, b) => b.trace - a.trace || b.revealed - a.revealed || a.i - b.i)[0];
    const wi = best.i;
    const w = best.w;
    // Če je igralec že pravilno začel besedo, razkrij eno črko več od tega,
    // kar je že sam našel.
    const cur = Math.max(revealCounts[wi] ?? 0, best.trace);
    const next = Math.max(cur + 1, 2);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);

    if (next >= w.cells.length) {
      // Reveal complete → auto-find the word
      setRevealCounts({ ...revealCounts, [wi]: 0 });
      const nextFound = [...found, wi];
      setFound(nextFound);
      if (nextFound.length === wordsFlat.length) {
        setGameOver(true);
        progress.clear();
        if (!once()) return;
        const r = await onSubmit({
          solved: true,
          mistakes,
          hintsUsed: hintsUsed + 1,
          gaveUp: false,
          durationMs: clock.freeze(),
        });
        completion.finish({ ...r, metric: { title: `${nextFound.length}/${wordsFlat.length}` } });
      }
    } else {
      setRevealCounts({ ...revealCounts, [wi]: next });
    }
  }

  function applySolution() {
    setFound(wordsFlat.map((_, i) => i));
    setGameOver(true);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) applySolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solutionView]);

  async function reveal() {
    if (gameOver) return;
    applySolution();
    progress.clear();
    if (!once()) return;
    const r = await onSubmit({
      solved: false,
      mistakes,
      hintsUsed,
      gaveUp: true,
      durationMs: clock.freeze(),
    });
    completion.finish({ ...r, metric: { title: `${found.length}/${wordsFlat.length}` } });
  }

  // Referenčna celica je 72 px; večje žive mreže se na telefonu skrčijo,
  // da vedno ostanejo znotraj igralnega stolpca.
  const GAP = 6;
  const CELL = useBoardCell({
    dim: Math.max(ROWS, COLS),
    base: 72,
    gap: GAP,
    reserve: 120,
    min: 32,
    maxFactor: 1,
  });
  const STEP = CELL + GAP;
  const BOARD_W = COLS * CELL + (COLS - 1) * GAP;
  const BOARD_H = ROWS * CELL + (ROWS - 1) * GAP;
  const center = (cell: number): [number, number] => {
    const r = Math.floor(cell / COLS),
      c = cell % COLS;
    return [c * STEP + CELL / 2, r * STEP + CELL / 2];
  };
  const dragPoints = drag.map((c) => center(c).join(",")).join(" ");
  const currentWord = drag.map((c) => flat[c]).join("");

  return (
    <>
      <GameShell
        game={game}
        startedAt={clock.startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        mistakes={mistakes}
        onHint={useHint}
        onGiveUp={reveal}
        puzzleTitle={theme}
      >
        <div className="flex flex-wrap justify-center gap-2">
          {wordsFlat.map((w, i) => {
            const isFound = found.includes(i);
            return (
              <span
                key={i}
                className={`inline-flex h-[38px] items-center justify-center rounded-[6px] border px-[10px] text-[13px] font-bold uppercase tracking-normal ${
                  isFound
                    ? "border-vijuga bg-vijuga-soft text-foreground"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                {isFound ? w.word : Array.from({ length: w.word.length }, () => "_").join(" ")}
              </span>
            );
          })}
        </div>

        <div className="mt-4 flex justify-center">
          <div
            ref={boardRef}
            className={`relative touch-none select-none ${flash === "bad" ? "motion-safe:animate-[shk_0.5s_ease]" : ""}`}
            style={{
              width: BOARD_W,
              height: BOARD_H,
            }}
            onPointerDown={onBoardDown}
          >
            <svg
              width={BOARD_W}
              height={BOARD_H}
              viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
              className="pointer-events-none absolute inset-0"
            >
              {found.map((wi) => {
                const w = wordsFlat[wi];
                const pts = w.cells.map((c) => center(c).join(",")).join(" ");
                const col = WORD_COLORS[wi % WORD_COLORS.length];
                return (
                  <polyline
                    key={wi}
                    points={pts}
                    fill="none"
                    stroke={col.line}
                    strokeWidth={CELL * 0.62}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.8"
                  />
                );
              })}
              {drag.length > 1 && (
                <polyline
                  points={dragPoints}
                  fill="none"
                  stroke={flash === "bad" ? "var(--danger)" : "var(--vijuga)"}
                  strokeWidth={CELL * 0.62}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.5"
                />
              )}
            </svg>
            {flat.map((ch, i) => {
              const r = Math.floor(i / COLS),
                c = i % COLS;
              const wi = foundCells.get(i);
              const isLocked = wi !== undefined;
              const col = isLocked ? WORD_COLORS[wi % WORD_COLORS.length] : null;
              const inDrag = drag.includes(i);
              const revWi = Object.entries(revealCounts).find(([w, n]) => {
                const idx = Number(w);
                if (found.includes(idx)) return false;
                return wordsFlat[idx]?.cells.slice(0, n).includes(i);
              });
              const isRev = !!revWi && !isLocked;
              return (
                <div
                  key={i}
                  data-vcell={i}
                  className="absolute grid place-items-center rounded-[10px] border font-extrabold"
                  style={{
                    left: c * STEP,
                    top: r * STEP,
                    width: CELL,
                    height: CELL,
                    fontSize: Math.min(30, CELL * 0.55),
                    background: col ? col.bg : inDrag ? "var(--foreground)" : "var(--card)",
                    borderColor: col
                      ? col.line
                      : inDrag
                        ? "var(--foreground)"
                        : isRev
                          ? "var(--vijuga)"
                          : "var(--border)",
                    color: col
                      ? "#1a1a1a"
                      : inDrag
                        ? "var(--primary-foreground)"
                        : "var(--foreground)",
                    zIndex: 2,
                  }}
                >
                  <span className="pointer-events-none">{ch}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex h-[30px] items-center justify-center text-center">
          {gameOver ? null : drag.length > 0 ? (
            <span className="text-[22px] font-bold uppercase tracking-normal text-foreground">
              {currentWord}
            </span>
          ) : null}
        </div>

        <div className="mt-1 text-center text-sm text-muted-foreground">
          {found.length} od {wordsFlat.length} besed
        </div>

        <GameActionBar>
          <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
            <Button
              variant="outline"
              size="xl"
              onClick={() => setDrag([])}
              disabled={gameOver || drag.length === 0}
              className={ACTION_BTN_OUTLINE}
            >
              Počisti
            </Button>
            <ShellHint disabled={gameOver} />
            <Button
              size="xl"
              onClick={() => commit()}
              disabled={gameOver || drag.length < 2}
              className={`${ACTION_BTN} disabled:bg-background`}
            >
              Potrdi besedo
            </Button>
          </div>
        </GameActionBar>
      </GameShell>
      {completion.node}
    </>
  );
}
