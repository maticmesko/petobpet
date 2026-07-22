import { useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

type Cell = [number, number];
interface WordDef { word: string; path: Cell[] }

/** 5×5 grid. Drag across adjacent letters to spell words; release to submit. */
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
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const size = Math.round(Math.sqrt(grid.length));
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [path, setPath] = useState<Cell[]>([]);
  const [foundIds, setFoundIds] = useState<Set<string>>(new Set());
  const [revealedCells, setRevealedCells] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<ResultInfo | null>(null);
  const dragging = useRef(false);
  const pathRef = useRef<Cell[]>([]);
  pathRef.current = path;

  const key = (r: number, c: number) => `${r},${c}`;
  const adjacent = ([r1, c1]: Cell, [r2, c2]: Cell) =>
    Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1 && !(r1 === r2 && c1 === c2);

  const foundCells = useMemo(() => {
    const s = new Set<string>();
    for (const w of words) if (foundIds.has(w.word)) w.path.forEach(([r, c]) => s.add(key(r, c)));
    return s;
  }, [foundIds, words]);

  function extend(r: number, c: number) {
    if (foundCells.has(key(r, c))) return;
    const cur = pathRef.current;
    const idx = cur.findIndex(([rr, cc]) => rr === r && cc === c);
    if (idx >= 0) {
      // backtrack
      if (idx !== cur.length - 1) setPath(cur.slice(0, idx + 1));
      return;
    }
    if (cur.length === 0) {
      setPath([[r, c]]);
      return;
    }
    if (!adjacent(cur[cur.length - 1], [r, c])) return;
    setPath([...cur, [r, c]]);
  }

  function submitCurrent() {
    const cur = pathRef.current;
    if (cur.length < 2) {
      setPath([]);
      return;
    }
    const spelled = cur.map(([r, c]) => grid[r * size + c]).join("");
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

  function cellFromPoint(x: number, y: number): Cell | null {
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
      if (cell) extend(cell[0], cell[1]);
    }
    function onUp() {
      if (!dragging.current) return;
      dragging.current = false;
      submitCurrent();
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
  }, [foundIds, foundCells]);

  function onCellDown(r: number, c: number) {
    if (foundCells.has(key(r, c))) return;
    dragging.current = true;
    setPath([[r, c]]);
  }

  function useHint() {
    if (hintsUsed >= 2) return;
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
        instructions={`Tema: ${theme}. Povleci po sosednjih črkah, da sestaviš besedo. Spusti prst za potrditev.`}
      >
        <div
          className="mx-auto grid gap-1.5 max-w-xs touch-none select-none"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }).map((_, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const letter = grid[i];
            const isFound = foundCells.has(key(r, c));
            const seqIdx = path.findIndex(([rr, cc]) => rr === r && cc === c);
            const isSel = seqIdx >= 0;
            const isRev = revealedCells.has(key(r, c));
            return (
              <div
                key={i}
                data-cell={`${r},${c}`}
                onPointerDown={(e) => {
                  (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
                  onCellDown(r, c);
                }}
                className={`aspect-square rounded-lg font-extrabold text-lg flex items-center justify-center transition-transform ${
                  isFound ? "text-white" : isSel ? "text-white scale-95" : "bg-muted"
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
                <span className="pointer-events-none">
                  {letter}
                  {isSel && <span className="block text-[9px] opacity-70 leading-none">{seqIdx + 1}</span>}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl bg-muted p-3 text-center">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Trenutna beseda</div>
          <div className="text-xl font-extrabold tabular tracking-wider min-h-7">{currentWord || "—"}</div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
            Najdene: {foundIds.size} / {words.length}
          </div>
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
