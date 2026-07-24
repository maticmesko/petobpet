import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

interface Checkpoint { r: number; c: number; n: number }

/** Planinka — draw a single Hamiltonian path from checkpoint 1 through numbered huts to summit. */
export function PlaninkaGame({
  game,
  size,
  points,
  solution,
  peakName,
  onSubmit,
}: {
  game: GameMeta;
  size: number;
  points: Checkpoint[];
  solution: Array<[number, number]>;
  peakName: string;
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const N = size;
  const SIZE = N * N;

  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [path, setPath] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [revealedSteps, setRevealedSteps] = useState(0); // hint: reveal N cells of solution
  const [result, setResult] = useState<ResultInfo | null>(null);

  const solutionFlat = useMemo(() => solution.map(([r, c]) => r * N + c), [solution, N]);
  const checkArr = useMemo(() => {
    const a = new Int8Array(SIZE);
    for (const p of points) a[p.r * N + p.c] = p.n;
    return a;
  }, [points, N, SIZE]);
  const maxChk = useMemo(() => points.reduce((a, p) => Math.max(a, p.n), 0), [points]);

  const pathRef = useRef(path);
  const solvedRef = useRef(solved);
  const drawingRef = useRef(false);
  const mistakeCooldown = useRef(0);
  useEffect(() => { pathRef.current = path; }, [path]);
  useEffect(() => { solvedRef.current = solved; }, [solved]);

  const adjacent = (a: number, b: number) => {
    const [r1, c1] = [Math.floor(a / N), a % N];
    const [r2, c2] = [Math.floor(b / N), b % N];
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  const nextCheckpointFor = (p: number[]) => {
    let n = 1;
    for (const cell of p) if (checkArr[cell]) n = checkArr[cell] + 1;
    return n;
  };

  const tryExtend = useCallback(async (cell: number) => {
    if (solvedRef.current || showSolution) return;
    const p = pathRef.current;
    if (p.length === 0) {
      if (checkArr[cell] === 1) setPath([cell]);
      return;
    }
    const last = p[p.length - 1];
    if (cell === last) return;
    if (p.length >= 2 && cell === p[p.length - 2]) { setPath(p.slice(0, -1)); return; }
    if (!adjacent(last, cell)) return;
    if (p.includes(cell)) return;
    const chk = checkArr[cell];
    if (chk !== 0 && chk !== nextCheckpointFor(p)) {
      const now = Date.now();
      if (now - mistakeCooldown.current > 500) {
        mistakeCooldown.current = now;
        setMistakes((m) => m + 1);
      }
      return;
    }
    const np = [...p, cell];
    setPath(np);
    if (np.length === SIZE) {
      if (checkArr[np[np.length - 1]] === maxChk) {
        setSolved(true);
        const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false });
        setTimeout(() => setResult(r), 1800);
      } else {
        setMistakes((m) => m + 1);
      }
    }
  }, [checkArr, showSolution, SIZE, maxChk, mistakes, hintsUsed, onSubmit]);

  const cellFromPoint = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const t = el?.closest<HTMLElement>("[data-pcell]");
    if (!t) return null;
    return parseInt(t.dataset.pcell!, 10);
  };

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drawingRef.current) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (cell !== null) tryExtend(cell);
    }
    function onUp() { drawingRef.current = false; }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [tryExtend]);

  function onBoardDown(e: React.PointerEvent) {
    if (solved || showSolution) return;
    e.preventDefault();
    drawingRef.current = true;
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell !== null) tryExtend(cell);
  }

  async function useHint() {
    if (solved) return;
    const next = Math.min(revealedSteps + 1, SIZE);
    setRevealedSteps(next);
    // Lock the path in to the revealed prefix
    setPath(solutionFlat.slice(0, next));
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
    if (next === SIZE) {
      setSolved(true);
      const r = await onSubmit({ solved: true, mistakes, hintsUsed: hintsUsed + 1, gaveUp: false });
      setTimeout(() => setResult(r), 1800);
    }
  }

  async function reveal() {
    if (solved) return;
    setShowSolution(true);
    setPath(solutionFlat);
    setSolved(true);
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true });
    setResult(r);
  }

  // layout
  const CELL = N === 5 ? 55 : N === 6 ? 48 : 42;
  const GAP = 4;
  const STEP = CELL + GAP;
  const BOARD = N * CELL + (N - 1) * GAP;
  const center = (cell: number): [number, number] => {
    const r = Math.floor(cell / N), c = cell % N;
    return [c * STEP + CELL / 2, r * STEP + CELL / 2];
  };
  const polyPts = path.map((c) => center(c).join(",")).join(" ");
  const nextChk = nextCheckpointFor(path);
  const revealedSet = new Set(solutionFlat.slice(0, revealedSteps));
  const color = `var(--${game.color})`;

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={reveal}
        puzzleTitle={peakName}
      >
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${(path.length / SIZE) * 100}%`, backgroundColor: color }}
            />
          </div>
          <span className="tabular">{path.length}/{SIZE}</span>
        </div>

        <div className="mt-3 flex justify-center">
          <div
            className="relative touch-none select-none rounded-xl bg-muted"
            style={{ width: BOARD, height: BOARD }}
            onPointerDown={onBoardDown}
          >
            <svg
              width={BOARD}
              height={BOARD}
              viewBox={`0 0 ${BOARD} ${BOARD}`}
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 5, filter: "drop-shadow(0 0 3px rgba(0,0,0,0.15))" }}
            >
              {path.length > 1 && (
                <>
                  {/* soft white halo so the line pops over squares */}
                  <polyline
                    points={polyPts}
                    fill="none"
                    stroke="white"
                    strokeWidth={CELL * 0.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.55"
                  />
                  <polyline
                    points={polyPts}
                    fill="none"
                    stroke={solved ? "hsl(150 65% 42%)" : "hsl(150 70% 40%)"}
                    strokeWidth={CELL * 0.28}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
              {path.length > 0 && (
                <circle
                  cx={center(path[path.length - 1])[0]}
                  cy={center(path[path.length - 1])[1]}
                  r={CELL * 0.16}
                  fill={solved ? "hsl(150 65% 42%)" : "hsl(150 70% 40%)"}
                  stroke="white"
                  strokeWidth="3"
                />
              )}
              {/* Re-render checkpoint markers ON TOP of the line so the numbers stay visible. */}
              {points.map((p) => {
                const [cx, cy] = center(p.r * N + p.c);
                const isSummit = p.n === maxChk;
                const isNext = p.n === nextChk && !solved;
                const fill = isSummit
                  ? "hsl(150 60% 30%)"
                  : isNext
                  ? "hsl(150 70% 40%)"
                  : "hsl(220 5% 40%)";
                return (
                  <g key={`chk-${p.n}`}>
                    <circle cx={cx} cy={cy} r={CELL * 0.32} fill={fill} stroke="white" strokeWidth={2.5} />
                    <text
                      x={cx}
                      y={cy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={CELL * 0.34}
                      fontWeight={900}
                      fill="white"
                      style={{ fontFamily: "'Libre Franklin', system-ui, sans-serif" }}
                    >
                      {isSummit ? "▲" : p.n}
                    </text>
                  </g>
                );
              })}
            </svg>
            {Array.from({ length: SIZE }, (_, i) => {
              const r = Math.floor(i / N), c = i % N;
              const chk = checkArr[i];
              const onPath = path.includes(i);
              const isNext = chk !== 0 && chk === nextChk && !solved;
              const isSummit = chk === maxChk && chk !== 0;
              const isRev = revealedSet.has(i) && !onPath;
              return (
                <div
                  key={i}
                  data-pcell={i}
                  className="absolute grid place-items-center rounded-md border"
                  style={{
                    left: c * STEP,
                    top: r * STEP,
                    width: CELL,
                    height: CELL,
                    background: onPath ? "var(--card)" : isRev ? `color-mix(in oklab, ${color} 20%, var(--card))` : "var(--card)",
                    borderColor: onPath ? color : "var(--border)",
                    zIndex: 2,
                  }}
                >
                  {chk !== 0 && (
                    <div
                      className="grid size-3/4 place-items-center rounded-full text-xs font-extrabold text-white"
                      style={{
                        background: isSummit
                          ? "linear-gradient(145deg, hsl(150 60% 40%), hsl(150 60% 25%))"
                          : isNext
                          ? `linear-gradient(145deg, ${color}, color-mix(in oklab, ${color} 65%, black))`
                          : "linear-gradient(145deg, hsl(220 5% 55%), hsl(220 5% 35%))",
                        boxShadow: isNext ? `0 0 0 3px color-mix(in oklab, ${color} 30%, transparent)` : "none",
                      }}
                    >
                      {isSummit ? "▲" : chk}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 min-h-6 text-center text-xs text-muted-foreground">
          {solved
            ? showSolution ? "Prikazana je rešitev." : `Vrh ${peakName} osvojen.`
            : path.length === 0
            ? "Začni pri koči 1 in vleci markacijo."
            : `Naslednja postojanka: ${Math.min(nextChk, maxChk)}`}
        </div>

        <div className="mt-3 flex gap-2">
          <button
            onClick={() => setPath((p) => p.slice(0, -1))}
            disabled={solved || path.length === 0}
            className="flex-1 rounded-full border border-border bg-card px-3 py-3 text-sm font-bold disabled:opacity-40"
          >
            ↶ Korak nazaj
          </button>
          <button
            onClick={() => setPath([])}
            disabled={solved || path.length === 0}
            className="flex-1 rounded-full border border-border bg-card px-3 py-3 text-sm font-bold disabled:opacity-40"
          >
            ↻ Ponastavi
          </button>
        </div>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
