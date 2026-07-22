import { useMemo, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

interface Item {
  id: string;
  label: string;
  year: number;
  category: string | null;
  fact: string | null;
}

export function CasovnicaGame({
  game,
  items,
  onSubmit,
}: {
  game: GameMeta;
  items: Item[];
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [locked, setLocked] = useState<Set<string>>(new Set()); // items revealed by hint

  const shuffled = useMemo(() => {
    const arr = [...items];
    const seed = items.map((i) => i.id).join("").length;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (i * seed + 11) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [items]);

  const [order, setOrder] = useState<Item[]>(shuffled);
  const [showYears, setShowYears] = useState(false);

  function move(idx: number, dir: -1 | 1) {
    const next = [...order];
    const to = idx + dir;
    if (to < 0 || to >= next.length) return;
    [next[idx], next[to]] = [next[to], next[idx]];
    setOrder(next);
  }

  async function check() {
    const sorted = [...items].sort((a, b) => a.year - b.year);
    const correct = order.every((it, i) => it.id === sorted[i].id);
    if (correct) {
      setShowYears(true);
      const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false });
      setResult(r);
    } else {
      setMistakes((m) => m + 1);
      // Highlight wrong positions
      alert("Zaporedje še ni pravilno. Poskusi znova.");
    }
  }

  function useHint() {
    if (hintsUsed >= 2) return;
    // Lock the oldest not yet locked into position 0/1/... — reveal correct index of one item
    const sorted = [...items].sort((a, b) => a.year - b.year);
    for (let i = 0; i < sorted.length; i++) {
      if (!locked.has(sorted[i].id)) {
        const target = sorted[i];
        // Move it to correct index
        const rest = order.filter((o) => o.id !== target.id && !locked.has(o.id));
        const lockedItems = order.filter((o) => locked.has(o.id));
        const next: Item[] = [];
        let idx = 0;
        for (let k = 0; k < order.length; k++) {
          if (k === i) next.push(target);
          else next.push(rest[idx++] ?? lockedItems.shift()!);
        }
        setOrder(next);
        const newLocked = new Set(locked);
        newLocked.add(target.id);
        setLocked(newLocked);
        setHints((h) => h + 1);
        setPenalty((p) => p + 30_000);
        return;
      }
    }
  }

  async function giveUp() {
    setShowYears(true);
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true });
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
        instructions="Razvrsti dogodke od najstarejšega (zgoraj) do najnovejšega (spodaj)."
      >
        <ol className="space-y-2">
          {order.map((it, i) => (
            <li
              key={it.id}
              className={`flex items-center gap-2 rounded-xl bg-card border border-border p-3 shadow-sm ${
                locked.has(it.id) ? "ring-2" : ""
              }`}
              style={{ borderColor: locked.has(it.id) ? `var(--${game.color})` : undefined }}
            >
              <div className="flex flex-col">
                <button
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="text-xs text-muted-foreground disabled:opacity-30"
                >
                  ▲
                </button>
                <button
                  onClick={() => move(i, 1)}
                  disabled={i === order.length - 1}
                  className="text-xs text-muted-foreground disabled:opacity-30"
                >
                  ▼
                </button>
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold leading-tight">{it.label}</div>
                {it.category && <div className="text-[10px] text-muted-foreground">{it.category}</div>}
              </div>
              {showYears ? (
                <div className="text-lg font-extrabold tabular" style={{ color: `var(--${game.color})` }}>{it.year}</div>
              ) : (
                <div className="text-xs text-muted-foreground font-bold">#{i + 1}</div>
              )}
            </li>
          ))}
        </ol>
        <button
          onClick={check}
          className="mt-4 w-full rounded-full px-5 py-4 font-extrabold text-white"
          style={{ backgroundColor: `var(--${game.color})` }}
        >
          Preveri
        </button>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
