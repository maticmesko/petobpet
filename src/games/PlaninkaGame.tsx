import { useMemo, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

interface Checkpoint { r: number; c: number; n: number }

/** Planinka (Zip) — draw a single path that visits every cell and passes checkpoints in order. */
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

  const pointMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of points) m.set(`${p.r},${p.c}`, p.n);
    return m;
  }, [points]);

  const key = (r: number, c: number) => `${r},${c}`;
  const inPath = (r: number, c: number) => path.some(([rr, cc]) => rr === r && cc === c);
  const adjacent = (a: [number, number], b: [number, number]) =>
    (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) === 1;

  function tap(r: number, c: number) {
    if (path.length === 0) {
      // Must start at checkpoint 1
      if (pointMap.get(key(r, c)) !== 1) return;
      setPath([[r, c]]);
      return;
    }
    // Undo to that cell
    const idx = path.findIndex(([rr, cc]) => rr === r && cc === c);
    if (idx >= 0) {
      setPath(path.slice(0, idx + 1));
      return;
    }
    const last = path[path.length - 1];
    if (!adjacent(last, [r, c])) return;
    // Checkpoint order rule
    const cp = pointMap.get(key(r, c));
    if (cp !== undefined) {
      const visitedCps = path.map((p) => pointMap.get(key(p[0], p[1]))).filter((n): n is number => n !== undefined);
      const lastN = visitedCps.length > 0 ? visitedCps[visitedCps.length - 1] : 0;
      if (cp !== lastN + 1) {
        setMistakes((m) => m + 1);
        return;
      }
    }
    const next: Array<[number, number]> = [...path, [r, c]];
    setPath(next);
    if (next.length === size * size) {
      // Check all checkpoints in order
      const cps = next.map((p) => pointMap.get(key(p[0], p[1]))).filter((n): n is number => n !== undefined);
      const inOrder = cps.every((n, i) => n === i + 1) && cps.length === points.length;
      if (inOrder) finish(true);
      else setMistakes((m) => m + 1);
    }
  }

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
        instructions={`Vrh: ${peakName}. Nariši eno pot čez vse celice, obiskujoč številke po vrsti.`}
      >
        <div
          className="mx-auto grid gap-1 max-w-[22rem]"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }).map((_, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const cp = pointMap.get(key(r, c));
            const inP = inPath(r, c);
            const rev = revealedSet.has(key(r, c));
            const stepIdx = path.findIndex(([rr, cc]) => rr === r && cc === c);
            return (
              <button
                key={i}
                onClick={() => tap(r, c)}
                className={`aspect-square rounded-md text-xs font-extrabold transition-all ${
                  inP ? "text-white" : "bg-muted hover:bg-accent"
                }`}
                style={{
                  backgroundColor: inP
                    ? `var(--${game.color})`
                    : rev
                    ? `var(--${game.color}-soft)`
                    : undefined,
                }}
              >
                {cp !== undefined ? (
                  <span className="block text-base">{cp}</span>
                ) : inP ? (
                  <span className="block text-[10px] opacity-80">{stepIdx + 1}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex justify-between text-xs text-muted-foreground">
          <div>Obiskano: <b className="text-foreground tabular">{path.length}/{size * size}</b></div>
          <button onClick={() => setPath([])} className="text-xs font-bold underline">
            Ponastavi pot
          </button>
        </div>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
