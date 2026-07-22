import { useEffect, useMemo, useRef, useState } from "react";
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
  const [locked, setLocked] = useState<Set<string>>(new Set());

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
  const [dragId, setDragId] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [ghostOffset, setGhostOffset] = useState(0);
  const [ghostWidth, setGhostWidth] = useState(0);
  const listRef = useRef<HTMLOListElement | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;

  function idxFromPoint(y: number): number | null {
    const list = listRef.current;
    if (!list) return null;
    const kids = Array.from(list.querySelectorAll<HTMLElement>("[data-item]"));
    for (let i = 0; i < kids.length; i++) {
      const rect = kids[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) return i;
    }
    return kids.length - 1;
  }

  useEffect(() => {
    if (!dragId) return;
    function onMove(e: PointerEvent) {
      setDragY(e.clientY - ghostOffset);
      const idx = idxFromPoint(e.clientY);
      if (idx !== null) setHoverIdx(idx);
    }
    function onUp() {
      const cur = orderRef.current;
      const from = cur.findIndex((it) => it.id === dragId);
      const to = hoverIdx;
      if (from >= 0 && to !== null && to !== from) {
        const next = [...cur];
        const [it] = next.splice(from, 1);
        next.splice(to, 0, it);
        setOrder(next);
      }
      setDragId(null);
      setHoverIdx(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragId, hoverIdx, ghostOffset]);

  function onItemDown(e: React.PointerEvent, it: Item) {
    if (locked.has(it.id) || showYears) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    setGhostOffset(e.clientY - rect.top);
    setGhostWidth(rect.width);
    setDragY(rect.top);
    setDragId(it.id);
    setHoverIdx(order.findIndex((x) => x.id === it.id));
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
      alert("Zaporedje še ni pravilno. Poskusi znova.");
    }
  }

  function useHint() {
    if (hintsUsed >= 2) return;
    const sorted = [...items].sort((a, b) => a.year - b.year);
    for (let i = 0; i < sorted.length; i++) {
      if (!locked.has(sorted[i].id)) {
        const target = sorted[i];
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

  const draggedItem = dragId ? order.find((o) => o.id === dragId) : null;

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={giveUp}
        instructions="Povleci dogodke: najstarejši zgoraj, najnovejši spodaj."
      >
        <ol ref={listRef} className="space-y-2 touch-none select-none relative">
          {order.map((it, i) => {
            const isDragging = it.id === dragId;
            const isLocked = locked.has(it.id);
            const showHover = dragId && hoverIdx === i && !isDragging;
            return (
              <li
                key={it.id}
                data-item={it.id}
                className={`transition-opacity ${isDragging ? "opacity-30" : ""}`}
              >
                {showHover && hoverIdx! < order.findIndex((o) => o.id === dragId) && (
                  <div className="h-1 rounded-full mb-2" style={{ backgroundColor: `var(--${game.color})` }} />
                )}
                <div
                  onPointerDown={(e) => onItemDown(e, it)}
                  className={`flex items-center gap-3 rounded-xl bg-card border border-border p-3 shadow-sm ${
                    isLocked ? "ring-2" : ""
                  }`}
                  style={{ borderColor: isLocked ? `var(--${game.color})` : undefined, cursor: "grab" }}
                >
                  <div className="text-muted-foreground text-lg leading-none">⋮⋮</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold leading-tight">{it.label}</div>
                    {it.category && <div className="text-[10px] text-muted-foreground">{it.category}</div>}
                  </div>
                  {showYears ? (
                    <div className="text-lg font-extrabold tabular shrink-0" style={{ color: `var(--${game.color})` }}>
                      {it.year}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground font-bold shrink-0">#{i + 1}</div>
                  )}
                </div>
                {showHover && hoverIdx! > order.findIndex((o) => o.id === dragId) && (
                  <div className="h-1 rounded-full mt-2" style={{ backgroundColor: `var(--${game.color})` }} />
                )}
              </li>
            );
          })}
        </ol>

        {draggedItem && (
          <div
            className="fixed z-50 pointer-events-none rounded-xl bg-card border-2 shadow-2xl p-3 flex items-center gap-3"
            style={{
              top: dragY,
              left: 16,
              width: ghostWidth,
              borderColor: `var(--${game.color})`,
            }}
          >
            <div className="text-muted-foreground text-lg leading-none">⋮⋮</div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold leading-tight">{draggedItem.label}</div>
              {draggedItem.category && (
                <div className="text-[10px] text-muted-foreground">{draggedItem.category}</div>
              )}
            </div>
          </div>
        )}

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
