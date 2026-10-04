import { useEffect, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { GameActionBar } from "@/components/GameActionBar";
import { Button } from "@/components/ui/button";
import { useBoardCell } from "@/lib/use-board-scale";
import { useSolutionView } from "@/lib/solution-view";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import {
  useGameProgress,
  useProgressAutosave,
} from "@/lib/game-progress";
import { toggle, isSolved, nextHint, solveLightsOut, type FluxBoard } from "@/lib/flux-solver";

export function FluxGame({
  game,
  size,
  initial,
  onSubmit,
}: {
  game: GameMeta;
  size: number;
  initial: boolean[];
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean; durationMs: number }) => Promise<ResultInfo>;
}) {
  interface Saved {
    board: FluxBoard;
    presses: number;
    hintsUsed: number;
    penaltyMs: number;
    elapsedMs?: number;
  }
  const progress = useGameProgress<Saved>();
  const saved = progress.initial;

  const clock = useActiveClock(saved?.elapsedMs ?? 0);
  const once = useOnceGuard();
  const [penaltyMs, setPenalty] = useState(saved?.penaltyMs ?? 0);
  const [hintsUsed, setHints] = useState(saved?.hintsUsed ?? 0);
  const [presses, setPresses] = useState(saved?.presses ?? 0);
  const [board, setBoard] = useState<FluxBoard>(() => {
    if (saved?.board?.length === size) return saved.board;
    const b: FluxBoard = [];
    for (let r = 0; r < size; r++) b.push(initial.slice(r * size, (r + 1) * size));
    return b;
  });
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [done, setDone] = useState(false);
  const completion = useCompletion(game);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    done ? null : { board, presses, hintsUsed, penaltyMs },
    clock.elapsed,
  );

  async function press(r: number, c: number) {
    if (done) return;
    const next = toggle(board, r, c);
    setBoard(next);
    setPresses((p) => p + 1);
    setHint(null);
    if (isSolved(next)) {
      setDone(true);
      progress.clear();
      if (!once()) return;
      const res = await onSubmit({ solved: true, mistakes: 0, hintsUsed, gaveUp: false, durationMs: clock.freeze() });
      const usedPresses = presses + 1;
      completion.finish({
            ...res,
            metric: {
              title: `${usedPresses} ${usedPresses === 1 ? "pritisk" : "pritiskov"}`,
            },
            hideTimeFacts: true,
          });
    }
  }

  function useHint() {
    if (done) return;
    const h = nextHint(board);
    setHint(h);
    setHints((n) => n + 1);
    setPenalty((p) => p + 30_000);
  }

  function applySolution() {
    const sol = solveLightsOut(board);
    let b = board;
    if (sol) {
      for (let i = 0; i < sol.length; i++) {
        if (sol[i] === 1) b = toggle(b, Math.floor(i / size), i % size);
      }
      setBoard(b);
    }
    setDone(true);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) applySolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solutionView]);

  async function reveal() {
    if (done) return;
    applySolution();
      progress.clear();
    if (!once()) return;
    const r = await onSubmit({ solved: false, mistakes: 0, hintsUsed, gaveUp: true, durationMs: clock.freeze() });
    completion.finish(r);
  }

  const color = `var(--${game.color})`;
  const CELL = useBoardCell({
    dim: size,
    base: size <= 5 ? 58 : size <= 7 ? 42 : 30,
    gap: 7,
    reserve: 150,
    maxFactor: size <= 5 ? 1.04 : 1,
  });

  function reset() {
    if (done) return;
    const next: FluxBoard = [];
    for (let r = 0; r < size; r++) next.push(initial.slice(r * size, (r + 1) * size));
    setBoard(next);
    setPresses(0);
    setHint(null);
  }

  return (
    <>
      <GameShell
        game={game}
        startedAt={clock.startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={reveal}
      >
        <p className="mx-auto max-w-[520px] text-center text-[15px] leading-[1.45]">
          Klik na polje preklopi njega in njegove sosede. Prižgi vsa polja!
        </p>

        <div
          className="mx-auto mt-4 grid gap-[7px]"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            width: size * CELL + (size - 1) * 7,
            maxWidth: "100%",
          }}
        >
          {board.flatMap((row, r) =>
            row.map((on, c) => {
              const isHint = hint && hint[0] === r && hint[1] === c;
              return (
                <button
                  key={`${r},${c}`}
                  onClick={() => press(r, c)}
                  className="aspect-square transition-colors duration-150"
                  aria-label={`Polje ${r + 1}, ${c + 1}${on ? ", prižgano" : ", ugasnjeno"}`}
                  style={{
                    backgroundColor: on ? color : "var(--muted)",
                    borderRadius: "var(--r-cell)",
                    outline: isHint ? `2px dashed ${color}` : undefined,
                    outlineOffset: isHint ? "2px" : undefined,
                  }}
                />
              );
            }),
          )}
        </div>
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Poteze: <strong className="font-serif text-foreground tabular">{presses}</strong>
        </p>
        <GameActionBar>
          <Button variant="outline" size="lg" onClick={reset} disabled={done} className="w-full border-[1.5px] border-foreground bg-background shadow-none">
            Ponastavi
          </Button>
        </GameActionBar>
      </GameShell>
      {completion.node}
    </>
  );
}

/** Internal board preview used by automated visual checks without saving a result. */
export function FluxBoardPreview({ size = 5 }: { size?: number }) {
  const game: GameMeta = {
    key: "flux",
    name: "Preklop",
    tagline: "Prižgi vsa polja.",
    shortHow: "Prižgi vsa polja.",
    emoji: "",
    color: "flux",
    route: "/igra/flux",
  };
  const initial = Array.from({ length: size * size }, (_, index) => {
    const row = Math.floor(index / size);
    const col = index % size;
    return row === 0 || row === size - 1 ? col % 2 === 0 : (row === 2 && (col === 0 || col === size - 1));
  });
  return <FluxGame game={game} size={size} initial={initial} onSubmit={async () => ({ solved: true, gaveUp: false, totalMs: 0, hintsUsed: 0, mistakes: 0 })} />;
}
