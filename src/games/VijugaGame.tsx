import { useMemo, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

type Cell = [number, number];
interface WordDef { word: string; path: Cell[] }

/** 5×5 grid. Tap adjacent letters to spell words. */
export function VijugaGame({
  game,
  grid,
  words,
  theme,
  onSubmit,
}: {
  game: GameMeta;
  grid: string[];         // 25 letters
  words: WordDef[];
  theme: string;
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const size = Math.round(Math.sqrt(grid.length));
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [path, setPath] = useState<Cell[]>([]);
  const [foundIds, setFoundIds] = useState<Set<string>>(new Set()); // word.word
  const [revealedCells, setRevealedCells] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<ResultInfo | null>(null);

  const key = (r: number, c: number) => `${r},${c}`;
  const inPath = (r: number, c: number) => path.some(([rr, cc]) => rr === r && cc === c);
  const adjacent = ([r1, c1]: Cell, [r2, c2]: Cell) => Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1 && !(r1 === r2 && c1 === c2);

  const foundCells = useMemo(() => {
    const s = new Set<string>();
    for (const w of words) {
      if (foundIds.has(w.word)) w.path.forEach(([r, c]) => s.add(key(r, c)));
    }
    return s;
  }, [foundIds, words]);

  function tap(r: number, c: number) {
    if (foundCells.has(key(r, c))) return;
    if (inPath(r, c)) {
      // Tapping the last cell removes it (undo). Tapping earlier cells resets to that point.
      const idx = path.findIndex(([rr, cc]) => rr === r && cc === c);
      setPath(path.slice(0, idx + 1));
      return;
    }
    if (path.length === 0) {
      setPath([[r, c]]);
      return;
    }
    const last = path[path.length - 1];
    if (!adjacent(last, [r, c])) return;
    setPath([...path, [r, c]]);
  }

  function submitWord() {
    const spelled = path.map(([r, c]) => grid[r * size + c]).join("");
    const match = words.find((w) => w.word === spelled && !foundIds.has(w.word));
    if (match) {
      const next = new Set(foundIds);
      next.add(match.word);
      setFoundIds(next);
      setPath([]);
      if (next.size === words.length) finish(true);
    } else {
      setMistakes((m) => m + 1);
      setPath([]);
    }
  }

  function useHint() {
    if (hintsUsed >= 2) return;
    // Reveal first letter of a not-found word
    const w = words.find((x) => !foundIds.has(x.word));
    if (!w) return;
    const [r, c] = w.path[0];
    const next = new Set(revealedCells);
    next.add(key(r, c));
    setRevealedCells(next);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
  }

  async function finish(solved: boolean) {
    const r = await onSubmit({ solved, mistakes, hintsUsed, gaveUp: !solved });
    setResult(r);
  }

  const currentWord = path.map(([r, c]) => grid[r * size + c]).join("");

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={() => finish(false)}
        instructions={`Tema: ${theme}. Poišči vseh ${words.length} besed z zaporednim tapkanjem sosednjih črk.`}
      >
        <div
          className="mx-auto grid gap-1.5 max-w-xs"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }).map((_, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const letter = grid[i];
            const isFound = foundCells.has(key(r, c));
            const isSel = inPath(r, c);
            const isRev = revealedCells.has(key(r, c));
            const seqIdx = path.findIndex(([rr, cc]) => rr === r && cc === c);
            return (
              <button
                key={i}
                onClick={() => tap(r, c)}
                className={`aspect-square rounded-lg font-extrabold text-lg transition-all ${
                  isFound ? "text-white" : isSel ? "text-white scale-95" : "bg-muted hover:bg-accent"
                }`}
                style={{
                  backgroundColor: isFound
                    ? `var(--${game.color})`
                    : isSel
                    ? "hsl(220 15% 20%)"
                    : isRev
                    ? `var(--${game.color}-soft)`
                    : undefined,
                }}
              >
                {letter}
                {isSel && seqIdx >= 0 && (
                  <span className="block text-[9px] opacity-70">{seqIdx + 1}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl bg-muted p-3 text-center">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Trenutna beseda</div>
          <div className="text-xl font-extrabold tabular tracking-wider">{currentWord || "—"}</div>
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={() => setPath([])} className="flex-1 rounded-full border border-border bg-card px-3 py-2.5 text-sm font-bold">
            Počisti
          </button>
          <button
            onClick={submitWord}
            disabled={path.length < 2}
            className="flex-1 rounded-full px-3 py-2.5 text-sm font-extrabold text-white disabled:opacity-40"
            style={{ backgroundColor: `var(--${game.color})` }}
          >
            Potrdi besedo
          </button>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Najdene: {foundIds.size} / {words.length}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {words.map((w) => (
              <span
                key={w.word}
                className="rounded-full px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: foundIds.has(w.word) ? `var(--${game.color})` : "var(--muted)",
                  color: foundIds.has(w.word) ? "white" : "var(--muted-foreground)",
                }}
              >
                {foundIds.has(w.word) ? w.word : "•".repeat(w.word.length)}
              </span>
            ))}
          </div>
        </div>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
