import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ShellHint, ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { GameActionBar } from "@/components/GameActionBar";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import { PEAK_CATALOG } from "@/lib/planinka-peaks";
import { useBoardCell } from "@/lib/use-board-scale";
import { PeakIcon } from "@/components/icons/PeakIcon";
import { Button } from "@/components/ui/button";
import { useGameProgress, useProgressAutosave } from "@/lib/game-progress";
import { markStreakAction } from "@/lib/streak-client";
import { planinkaHintPath } from "@/lib/planinka-hint";

interface Checkpoint {
  r: number;
  c: number;
  n: number;
}
type Wall = [number, number, number, number];

/** Planinka — draw a single Hamiltonian path from checkpoint 1 through numbered huts to summit. */
export function PlaninkaGame({
  game,
  size,
  points,
  solution,
  peakName,
  blocked = [],
  walls = [],
  onSubmit,
}: {
  game: GameMeta;
  size: number;
  points: Checkpoint[];
  solution: Array<[number, number]>;
  peakName: string;
  blocked?: Array<[number, number]>;
  walls?: Wall[];
  onSubmit: (r: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }) => Promise<ResultInfo>;
}) {
  const N = size;
  const SIZE = N * N;
  /** Zaprta polja (skale) — pot jih ne obišče. */
  const blockedSet = useMemo(() => new Set(blocked.map(([r, c]) => r * N + c)), [blocked, N]);
  /** Bariere med sosednjimi polji — pot jih ne sme prekoračiti. */
  const wallSet = useMemo(() => {
    const s = new Set<string>();
    for (const [r1, c1, r2, c2] of walls) {
      const a = r1 * N + c1,
        b = r2 * N + c2;
      s.add(a < b ? `${a}-${b}` : `${b}-${a}`);
    }
    return s;
  }, [walls, N]);
  /** Število polj, ki jih je treba obiskati. */
  const TOTAL = SIZE - blockedSet.size;

  interface Saved {
    path: number[];
    revealedSteps: number;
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
  const [path, setPath] = useState<number[]>(saved?.path ?? []);
  const [solved, setSolved] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [revealedSteps, setRevealedSteps] = useState(saved?.revealedSteps ?? 0); // hint: reveal N cells of solution
  const [hintNote, setHintNote] = useState<string | null>(null);
  const completion = useCompletion(game);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    solved ? null : { path, revealedSteps, hintsUsed, penaltyMs, mistakes },
    clock.elapsed,
  );

  const solutionFlat = useMemo(() => solution.map(([r, c]) => r * N + c), [solution, N]);
  const peakInfo = PEAK_CATALOG[peakName];
  const peakFacts = useMemo(() => {
    const arr: Array<{ icon: ReactNode; title: string; body?: string }> = [];
    arr.push({
      icon: <PeakIcon size={22} variant="summit" />,
      title: `Osvojil/a si ${peakName}`,
      body: peakInfo ? `Nadmorska višina: ${peakInfo.elevation_m} m.` : undefined,
    });
    if (peakInfo?.funfact) arr.push({ icon: "📖", title: "Ali si vedel?", body: peakInfo.funfact });
    return arr;
  }, [peakName, peakInfo]);
  const withPeak = (r: ResultInfo): ResultInfo => ({
    ...r,
    extraFacts: [...peakFacts, ...(r.extraFacts ?? [])],
  });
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
  useEffect(() => {
    pathRef.current = path;
  }, [path]);
  useEffect(() => {
    solvedRef.current = solved;
  }, [solved]);

  const adjacent = (a: number, b: number) => {
    const [r1, c1] = [Math.floor(a / N), a % N];
    const [r2, c2] = [Math.floor(b / N), b % N];
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    return !wallSet.has(key);
  };

  const nextCheckpointFor = (p: number[]) => {
    let n = 1;
    for (const cell of p) if (checkArr[cell]) n = checkArr[cell] + 1;
    return n;
  };

  const tryExtend = useCallback(
    async (cell: number) => {
      if (solvedRef.current || showSolution) return;
      const p = pathRef.current;
      if (blockedSet.has(cell)) return;
      if (p.length === 0) {
        if (checkArr[cell] === 1) setPath([cell]);
        return;
      }
      const last = p[p.length - 1];
      if (cell === last) return;
      if (p.length >= 2 && cell === p[p.length - 2]) {
        setPath(p.slice(0, -1));
        return;
      }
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
      setHintNote(null);
      setPath(np);
      if (np.length >= 2) markStreakAction("planinka");
      if (np.length === TOTAL) {
        if (checkArr[np[np.length - 1]] === maxChk) {
          setSolved(true);
          progress.clear();
          if (!once()) return;
          const r = await onSubmit({
            solved: true,
            mistakes,
            hintsUsed,
            gaveUp: false,
            durationMs: clock.freeze(),
          });
          completion.finish(withPeak(r));
        } else {
          setMistakes((m) => m + 1);
        }
      }
    },
    [checkArr, showSolution, TOTAL, maxChk, mistakes, hintsUsed, onSubmit, blockedSet, wallSet],
  );

  // Najbližje polje glede na koordinate na plošči — večja toleranca olajša vlečenje.
  const boardRef = useRef<HTMLDivElement | null>(null);
  const cellFromPoint = (x: number, y: number): number | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const scale = rect.width / BOARD || 1;
    const bx = (x - rect.left) / scale;
    const by = (y - rect.top) / scale;
    const c = Math.round((bx - CELL / 2) / STEP);
    const r = Math.round((by - CELL / 2) / STEP);
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    const dist = Math.hypot(bx - (c * STEP + CELL / 2), by - (r * STEP + CELL / 2));
    if (dist > CELL * 0.9) return null;
    const cell = r * N + c;
    if (blockedSet.has(cell)) return null;
    return cell;
  };

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drawingRef.current) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (cell !== null) tryExtend(cell);
    }
    function onUp() {
      drawingRef.current = false;
    }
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
    try {
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    } catch {
      /* iOS */
    }
    drawingRef.current = true;
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell !== null) tryExtend(cell);
  }

  async function useHint() {
    if (solved) return;
    // Namig gradi na TRENUTNI poti: ohrani čim daljši še rešljiv del in doda
    // naslednje pravilne korake. Napačne korake odstrani sam.
    const board = {
      n: N,
      blocked: blockedSet,
      walls: wallSet,
      checks: checkArr,
      total: TOTAL,
      maxCheck: maxChk,
    };
    const before = path.length;
    const next = planinkaHintPath(board, path, solutionFlat);
    let common = 0;
    while (common < before && common < next.length && path[common] === next[common]) common++;
    setHintNote(
      common < before
        ? `Namig: pot od ${common}. polja naprej ni vodila do cilja — popravljena je in nadaljevana.`
        : "Namig: pot je nadaljevana po pravilni smeri.",
    );
    setRevealedSteps(next.length);
    setPath(next);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
    if (next.length >= TOTAL && checkArr[next[next.length - 1]] === maxChk) {
      setSolved(true);
      progress.clear();
      if (!once()) return;
      const r = await onSubmit({
        solved: true,
        mistakes,
        hintsUsed: hintsUsed + 1,
        gaveUp: false,
        durationMs: clock.freeze(),
      });
      completion.finish(withPeak(r));
    }
  }

  function applySolution() {
    setShowSolution(true);
    setPath(solutionFlat);
    setSolved(true);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) applySolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solutionView]);

  async function reveal() {
    if (solved) return;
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
    completion.finish(withPeak(r));
  }

  // layout — V8 keeps the mountain board compact on larger screens and fluid on phones.
  const GAP = 4;
  const CELL = useBoardCell({
    dim: N,
    base: N <= 5 ? 56 : N === 6 ? 47 : N === 7 ? 40 : N === 8 ? 35 : N === 9 ? 31 : 28,
    gap: GAP,
    reserve: 120,
    min: 28,
    maxFactor: 1.45,
  });
  const STEP = CELL + GAP;
  const BOARD = N * CELL + (N - 1) * GAP;
  const center = (cell: number): [number, number] => {
    const r = Math.floor(cell / N),
      c = cell % N;
    return [c * STEP + CELL / 2, r * STEP + CELL / 2];
  };
  const polyPts = path.map((c) => center(c).join(",")).join(" ");
  const nextChk = nextCheckpointFor(path);
  const revealedSet = new Set(path.slice(0, revealedSteps));
  const color = `var(--${game.color})`;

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
        puzzleTitle={peakName}
      >
        <p className="mx-auto max-w-xl text-center game-instruction">
          Poveži markacije po vrsti, stopi na vsako polje in končaj na vrhu.
        </p>

        <div className="mt-3.5 flex justify-center">
          <div
            ref={boardRef}
            className="relative touch-none select-none rounded-[10px] bg-muted"
            style={{ width: BOARD, height: BOARD }}
            onPointerDown={onBoardDown}
          >
            <svg
              width={BOARD}
              height={BOARD}
              viewBox={`0 0 ${BOARD} ${BOARD}`}
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 5 }}
            >
              {path.length > 1 && (
                <>
                  {/* Debela poltransparentna črta, enako kot pri Vijugi. */}
                  <polyline
                    points={polyPts}
                    fill="none"
                    stroke={color}
                    strokeWidth={CELL * 0.62}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.45"
                  />
                </>
              )}
              {path.length > 0 && (
                <circle
                  cx={center(path[path.length - 1])[0]}
                  cy={center(path[path.length - 1])[1]}
                  r={CELL * 0.2}
                  fill={color}
                  stroke="var(--card)"
                  strokeWidth={3}
                />
              )}

              {/* Bariere — pregrade med sosednjimi polji. */}
              {walls.map(([r1, c1, r2, c2], i) => {
                const horiz = r1 === r2; // sosednja stolpca → navpična pregrada
                const rr = Math.min(r1, r2),
                  cc = Math.min(c1, c2);
                const thick = Math.max(3, GAP);
                const len = CELL + GAP;
                const x = horiz ? cc * STEP + CELL + GAP / 2 - thick / 2 : cc * STEP - GAP / 2;
                const y = horiz ? rr * STEP - GAP / 2 : rr * STEP + CELL + GAP / 2 - thick / 2;
                return (
                  <rect
                    key={`w-${i}`}
                    x={x}
                    y={y}
                    width={horiz ? thick : len}
                    height={horiz ? len : thick}
                    fill="var(--foreground)"
                  />
                );
              })}
            </svg>
            {Array.from({ length: SIZE }, (_, i) => {
              const r = Math.floor(i / N),
                c = i % N;
              const onPath = path.includes(i);
              const isRev = revealedSet.has(i) && !onPath;
              const isBlocked = blockedSet.has(i);
              return (
                <div
                  key={i}
                  data-pcell={i}
                  className="absolute border"
                  style={{
                    left: c * STEP,
                    top: r * STEP,
                    width: CELL,
                    height: CELL,
                    display: "grid",
                    placeItems: "center",
                    fontSize: CELL * 0.42,
                    lineHeight: 1,
                    background: isBlocked
                      ? "color-mix(in oklab, var(--foreground) 14%, var(--muted))"
                      : onPath
                        ? `color-mix(in oklab, ${color} 12%, var(--card))`
                        : isRev
                          ? `color-mix(in oklab, ${color} 20%, var(--card))`
                          : "var(--card)",
                    borderColor: isBlocked
                      ? "color-mix(in oklab, var(--foreground) 35%, transparent)"
                      : onPath
                        ? color
                        : "var(--border)",
                    borderRadius: "var(--r-cell)",
                    zIndex: 2,
                  }}
                >
                  {isBlocked && (
                    <PeakIcon
                      size={Math.round(CELL * 0.56)}
                      className="pointer-events-none text-muted-foreground"
                    />
                  )}
                </div>
              );
            })}

            {points.map((point) => {
              const cell = point.r * N + point.c;
              const [cx, cy] = center(cell);
              const isSummit = point.n === maxChk;
              const isNext = point.n === nextChk && !solved;
              const markerSize = Math.min(32, CELL * 0.7);
              return (
                <div
                  key={`checkpoint-${point.n}`}
                  className={`pointer-events-none absolute grid place-items-center rounded-full font-sans text-[15px] font-extrabold ${
                    isSummit
                      ? "border-[3px] border-planinka bg-card text-planinka"
                      : "border border-planinka bg-planinka text-planinka-foreground"
                  } ${isNext ? "ring-[3px] ring-planinka/20" : ""}`}
                  style={{
                    left: cx - markerSize / 2,
                    top: cy - markerSize / 2,
                    width: markerSize,
                    height: markerSize,
                    zIndex: 6,
                  }}
                >
                  {isSummit ? (
                    <PeakIcon size={Math.round(markerSize * 0.62)} strokeWidth={1.6} />
                  ) : (
                    point.n
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 text-center text-[13px] tabular-nums text-muted-foreground">
          {path.length} / {TOTAL} polj
        </div>

        <GameActionBar
          hint={
            solved
              ? showSolution
                ? "Prikazana je rešitev."
                : `Vrh ${peakName} osvojen.`
              : path.length === 0
                ? "Začni pri markaciji 1."
                : (hintNote ?? `Naslednja markacija: ${Math.min(nextChk, maxChk)}`)
          }
        >
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="xl"
              onClick={() => setPath((p) => p.slice(0, -1))}
              disabled={solved || path.length === 0}
              className={ACTION_BTN_OUTLINE}
            >
              Razveljavi
            </Button>
            <Button
              variant="outline"
              size="xl"
              onClick={() => setPath([])}
              disabled={solved || path.length === 0}
              className={ACTION_BTN_OUTLINE}
            >
              Ponastavi
            </Button>
            <ShellHint disabled={solved} />
          </div>
        </GameActionBar>
      </GameShell>
      {completion.node}
    </>
  );
}
