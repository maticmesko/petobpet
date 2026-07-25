import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

/** Časovnica — drag cards into chronological order. On "Preveri" correctly placed cards lock. */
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

  // deterministic shuffle so each day is the same
  const initialOrder = useMemo(() => {
    const idxs = items.map((_, i) => i);
    const seed = items.map((i) => i.id).join("").length + 3;
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = (i * seed + 11) % (i + 1);
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    if (idxs.every((v, i) => v === i)) idxs.reverse();
    return idxs;
  }, [items]);

  const correctOrder = useMemo(
    () => items.map((_, i) => i).sort((a, b) => items[a].year - items[b].year),
    [items],
  );

  const [order, setOrder] = useState<number[]>(initialOrder);
  const [locked, setLocked] = useState<boolean[]>(() => items.map(() => false));
  const [justChecked, setJustChecked] = useState(false);
  const [shake, setShake] = useState(false);
  const [solved, setSolved] = useState(false);
  const [showYears, setShowYears] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);

  const orderRef = useRef(order);
  const lockedRef = useRef(locked);
  const draggingRef = useRef(false);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  useEffect(() => { orderRef.current = order; }, [order]);
  useEffect(() => { lockedRef.current = locked; }, [locked]);

  // Reorder respecting locked slots
  const moveTo = useCallback((fromPos: number, toPos: number) => {
    const ord = orderRef.current;
    const lk = lockedRef.current;
    if (lk[fromPos] || lk[toPos]) return;
    const freePos = ord.map((_, i) => i).filter((i) => !lk[i]);
    const freeItems = freePos.map((p) => ord[p]);
    const a = freePos.indexOf(fromPos);
    const b = freePos.indexOf(toPos);
    if (a < 0 || b < 0 || a === b) return;
    const moved = freeItems.splice(a, 1)[0];
    freeItems.splice(b, 0, moved);
    const next = [...ord];
    freePos.forEach((p, k) => { next[p] = freeItems[k]; });
    setOrder(next);
  }, []);

  function posFromPoint(y: number): number | null {
    for (let i = 0; i < rowRefs.current.length; i++) {
      const el = rowRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) return i;
    }
    return null;
  }

  function onPointerDown(e: React.PointerEvent, pos: number) {
    if (solved || locked[pos]) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    draggingRef.current = true;
    setDragId(order[pos]);
    setJustChecked(false);
  }

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!draggingRef.current || dragId === null) return;
      const target = posFromPoint(e.clientY);
      if (target === null) return;
      const cur = orderRef.current.indexOf(dragId);
      if (cur !== target) moveTo(cur, target);
    }
    function onUp() {
      draggingRef.current = false;
      setDragId(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragId, moveTo]);

  function nudge(pos: number, dir: -1 | 1) {
    if (solved || locked[pos]) return;
    let t = pos + dir;
    while (t >= 0 && t < order.length && locked[t]) t += dir;
    if (t < 0 || t >= order.length) return;
    moveTo(pos, t);
    setJustChecked(false);
  }

  async function confirm() {
    if (solved) return;
    const nextLocked = order.map((itemIdx, pos) => correctOrder[pos] === itemIdx);
    const anyWrong = nextLocked.some((v) => !v);
    setLocked(nextLocked);
    setJustChecked(true);
    if (!anyWrong) {
      setSolved(true);
      setShowYears(true);
      const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false });
      setTimeout(() => setResult(r), 1800);
    } else {
      setMistakes((m) => m + 1);
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  }

  function useHint() {
    if (solved) return;
    // Lock one currently-wrong card into its correct slot
    for (let i = 0; i < correctOrder.length; i++) {
      if (locked[i]) continue;
      const target = correctOrder[i];
      if (order[i] === target) continue;
      const from = order.indexOf(target);
      moveTo(from, i);
      const newLocked = [...locked];
      newLocked[i] = true;
      setLocked(newLocked);
      setHints((h) => h + 1);
      setPenalty((p) => p + 30_000);
      setJustChecked(false);
      return;
    }
  }

  async function reveal() {
    if (solved) return;
    setOrder(correctOrder);
    setLocked(correctOrder.map(() => true));
    setSolved(true);
    setShowYears(true);
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true });
    setResult(r);
  }

  const lockedCount = locked.filter(Boolean).length;
  const color = `var(--${game.color})`;

  const puzzleTitle = items[0]?.category ?? undefined;

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={reveal}
        puzzleTitle={puzzleTitle ?? undefined}
      >
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">▲ najstarejše</div>
        <div className="mt-1 space-y-1.5 touch-none select-none">
          {order.map((itemIdx, pos) => {
            const item = items[itemIdx];
            const isLocked = locked[pos];
            const isWrong = justChecked && !isLocked && !solved;
            const isDragging = dragId === itemIdx;
            return (
              <div
                key={itemIdx}
                ref={(el) => { rowRefs.current[pos] = el; }}
                onPointerDown={(e) => onPointerDown(e, pos)}
                className={`flex items-center gap-2.5 border-[1.5px] p-3 transition-all ${
                  isLocked ? "border-foreground" : isWrong ? "bg-red-50 border-red-300" : "bg-card border-border"
                } ${isDragging ? "opacity-50" : ""} ${isWrong && shake ? "animate-[shk_0.5s_ease]" : ""}`}
                style={{
                  cursor: isLocked || solved ? "default" : "grab",
                  borderColor: isLocked ? color : undefined,
                  backgroundColor: isLocked ? `color-mix(in oklab, ${color} 8%, var(--card))` : undefined,
                  borderRadius: "var(--r-card)",
                }}
              >
                <div
                  className="grid size-7 shrink-0 place-items-center text-xs font-extrabold tabular"
                  style={{
                    backgroundColor: isLocked ? color : "transparent",
                    color: isLocked ? "white" : "var(--muted-foreground)",
                    borderRadius: "var(--r-cell)",
                  }}
                >
                  {isLocked ? "✓" : pos + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold leading-tight">{item.label}</div>
                  {showYears && (
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular text-white"
                        style={{ backgroundColor: color }}
                      >
                        {item.year < 0 ? `${Math.abs(item.year)} pr. n. št.` : item.year}
                      </span>
                    </div>
                  )}
                  {showYears && item.fact && (
                    <div className="mt-1 text-[11px] leading-snug text-muted-foreground">{item.fact}</div>
                  )}
                </div>
                {!solved && !isLocked && (
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => nudge(pos, -1)}
                      className="grid h-5 w-6 place-items-center rounded border border-border bg-background text-[9px] text-muted-foreground"
                      aria-label="Premakni navzgor"
                    >
                      ▲
                    </button>
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => nudge(pos, 1)}
                      className="grid h-5 w-6 place-items-center rounded border border-border bg-background text-[9px] text-muted-foreground"
                      aria-label="Premakni navzdol"
                    >
                      ▼
                    </button>
                  </div>
                )}
                {!solved && isLocked && <div className="shrink-0 text-sm opacity-70">🔒</div>}
              </div>
            );
          })}
        </div>
        <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">▼ najnovejše</div>

        <div className="mt-3 text-center text-xs text-muted-foreground">
          {solved
            ? "Časovnica sestavljena."
            : justChecked
            ? `${lockedCount} od ${items.length} na pravem mestu.`
            : "Vleci kartice ali uporabi puščice."}
        </div>

        <button
          onClick={confirm}
          disabled={solved}
          className="mt-4 w-full h-14 rounded-2xl text-[16px] font-bold text-white disabled:opacity-30 disabled:bg-muted disabled:text-muted-foreground"
          style={{ backgroundColor: solved ? undefined : color }}
        >
          Potrdi razporeditev
        </button>

        <style>{`@keyframes shk{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}45%{transform:translateX(6px)}70%{transform:translateX(-4px)}}`}</style>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
