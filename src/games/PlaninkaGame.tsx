import { useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

interface Checkpoint { r: number; c: number; n: number }

/** Planinka — drag from checkpoint 1 across every cell, visiting numbers in order. */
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
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [path, setPath] = useState<Array<[number, number]>>([]);
  const [revealedPrefix, setRevealedPrefix] = useState(0);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const dragging = useRef(false);
  const pathRef = useRef<Array<[number, number]>>([]);
  pathRef.current = path;
  const mistakeCooldown = useRef(0);

  const pointMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of points) m.set(`${p.r},${p.c}`, p.n);
    return m;
  }, [points]);

  const key = (r: number, c: number) => `${r},${c}`;
  const adjacent = (a: [number, number], b: [number, number]) =>
    Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

  function tryExtend(r: number, c: number) {
    const cur = pathRef.current;
    if (cur.length === 0) {
      if (pointMap.get(key(r, c)) !== 1) return;
      setPath([[r, c]]);
      return;
    }
    const idx = cur.findIndex(([rr, cc]) => rr === r && cc === c);
    if (idx >= 0) {
      if (idx !== cur.length - 1) setPath(cur.slice(0, idx + 1));
      return;
    }
    const last = cur[cur.length - 1];
    if (!adjacent(last, [r, c])) return;
    const cp = pointMap.get(key(r, c));
    if (cp !== undefined) {
      const visited = cur
        .map((p) => pointMap.get(key(p[0], p[1])))
        .filter((n): n is number => n !== undefined);
      const lastN = visited.length > 0 ? visited[visited.length - 1] : 0;
      if (cp !== lastN + 1) {
        const now = Date.now();
        if (now - mistakeCooldown.current > 500) {
          mistakeCooldown.current = now;
          setMistakes((m) => m + 1);
        }
        return;
      }
    }
    const next: Array<[number, number]> = [...cur, [r, c]];
    setPath(next);
    if (next.length === size * size) {
      const cps = next.map((p) => pointMap.get(key(p[0], p[1]))).filter((n): n is number => n !== undefined);
      const inOrder = cps.every((n, i) => n === i + 1) && cps.length === points.length;
      if (inOrder) finish(true);
      else setMistakes((m) => m + 1);
    }
  }

  function cellFromPoint(x: number, y: number): [number, number] | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const target = el?.closest<HTMLElement>("[data-cell]");
    if (!target) return null;
    const [r, c] = target.dataset.cell!.split(",").map(Number);
    return [r, c];
  }

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!dragging.current) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (cell) tryExtend(cell[0], cell[1]);
    }
    function onUp() {
      dragging.current = false;
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useHint() {
    if (hintsUsed >= 2) return;
    setRevealedPrefix((p) => Math.min(p + Math.ceil(solution.length / 4), solution.length));
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
  }

  async function finish(solved: boolean) {
    const r = await onSubmit({ solved, mistakes, hintsUsed, gaveUp: !solved });
    setResult(r);
  }

  const revealedSet = new Set(solution.slice(0, revealedPrefix).map(([r, c]) => key(r, c)));

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={() => finish(false)}
        instructions={`Vrh: ${peakName}. Povleci prst od 1 dalje čez vse celice, obiskuj številke po vrsti.`}
      >
        <div
          className="mx-auto grid gap-1 max-w-[22rem] touch-none select-none"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }).map((_, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const cp = pointMap.get(key(r, c));
            const stepIdx = path.findIndex(([rr, cc]) => rr === r && cc === c);
            const inP = stepIdx >= 0;
            const rev = revealedSet.has(key(r, c));
            return (
              <div
                key={i}
                data-cell={`${r},${c}`}
                onPointerDown={(e) => {
                  (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
                  dragging.current = true;
                  tryExtend(r, c);
                }}
                className={`aspect-square rounded-md text-xs font-extrabold flex items-center justify-center transition-colors ${
                  inP ? "text-white" : "bg-muted"
                }`}
                style={{
                  backgroundColor: inP
                    ? `var(--${game.color})`
                    : rev
                    ? `var(--${game.color}-soft)`
                    : undefined,
                }}
              >
                <span className="pointer-events-none">
                  {cp !== undefined ? (
                    <span className="block text-base">{cp}</span>
                  ) : inP ? (
                    <span className="block text-[10px] opacity-80">{stepIdx + 1}</span>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex justify-between text-xs text-muted-foreground">
          <div>
            Obiskano: <b className="text-foreground tabular">{path.length}/{size * size}</b>
          </div>
          <button onClick={() => setPath([])} className="text-xs font-bold underline">
            Ponastavi pot
          </button>
        </div>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
