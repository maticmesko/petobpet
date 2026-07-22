import { useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";
import { toggle, isSolved, nextHint, type FluxBoard } from "@/lib/flux-solver";

export function FluxGame({
  game,
  size,
  initial,
  onSubmit,
}: {
  game: GameMeta;
  size: number;
  initial: boolean[];
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [presses, setPresses] = useState(0);
  const [board, setBoard] = useState<FluxBoard>(() => {
    const b: FluxBoard = [];
    for (let r = 0; r < size; r++) b.push(initial.slice(r * size, (r + 1) * size));
    return b;
  });
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<ResultInfo | null>(null);

  async function press(r: number, c: number) {
    const next = toggle(board, r, c);
    setBoard(next);
    setPresses((p) => p + 1);
    setHint(null);
    if (isSolved(next)) {
      const res = await onSubmit({ solved: true, mistakes: 0, hintsUsed, gaveUp: false });
      setResult(res);
    }
  }

  function useHint() {
    if (hintsUsed >= 2) return;
    const h = nextHint(board);
    setHint(h);
    setHints((n) => n + 1);
    setPenalty((p) => p + 30_000);
  }

  async function giveUp() {
    const r = await onSubmit({ solved: false, mistakes: 0, hintsUsed, gaveUp: true });
    setResult(r);
  }

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={giveUp}
        instructions="Prižgi vseh 25 celic. Dotik obrne izbrano celico in vse štiri sosede."
      >
        <div
          className="mx-auto grid gap-1.5 max-w-xs"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {board.flatMap((row, r) =>
            row.map((on, c) => {
              const isHint = hint && hint[0] === r && hint[1] === c;
              return (
                <button
                  key={`${r},${c}`}
                  onClick={() => press(r, c)}
                  className={`aspect-square rounded-lg transition-all ${
                    on ? "shadow-lg scale-[1.02]" : "bg-slate-200"
                  }`}
                  style={{
                    backgroundColor: on ? `var(--${game.color})` : undefined,
                    outline: isHint ? `3px dashed hsl(45 100% 50%)` : undefined,
                    outlineOffset: isHint ? "2px" : undefined,
                  }}
                />
              );
            }),
          )}
        </div>
        <div className="mt-4 flex justify-center gap-6 text-xs text-muted-foreground">
          <div>Pritiski: <b className="text-foreground tabular">{presses}</b></div>
        </div>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
