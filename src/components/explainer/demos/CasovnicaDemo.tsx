import { useEffect, useRef, useState } from "react";

interface EventCard {
  id: string;
  label: string;
  year: number;
}

const CARDS: EventCard[] = [
  { id: "iphone", label: "Prvi iPhone", year: 2007 },
  { id: "titanik", label: "Titanik odpluje", year: 1912 },
  { id: "luna", label: "Človek stopi na Luno", year: 1969 },
];

export function CasovnicaDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const correct = [...CARDS].sort((a, b) => a.year - b.year).map((c) => c.id);
  const [order, setOrder] = useState<string[]>(CARDS.map((c) => c.id)); // intentionally wrong
  const [locked, setLocked] = useState<boolean[]>([false, false, false]);
  const [solved, setSolved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showYears, setShowYears] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const orderRef = useRef(order);
  const lockedRef = useRef(locked);
  const draggingRef = useRef(false);
  useEffect(() => {
    orderRef.current = order;
  }, [order]);
  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

  function moveTo(fromPos: number, toPos: number) {
    const ord = orderRef.current;
    const lk = lockedRef.current;
    if (lk[fromPos] || lk[toPos]) return;
    const free = ord.map((_, i) => i).filter((i) => !lk[i]);
    const items = free.map((p) => ord[p]);
    const a = free.indexOf(fromPos),
      b = free.indexOf(toPos);
    if (a < 0 || b < 0 || a === b) return;
    const [moved] = items.splice(a, 1);
    items.splice(b, 0, moved);
    const next = [...ord];
    free.forEach((p, k) => {
      next[p] = items[k];
    });
    setOrder(next);
  }

  function posFromPoint(y: number): number | null {
    for (let i = 0; i < rowRefs.current.length; i++) {
      const el = rowRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) return i;
    }
    return null;
  }

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!draggingRef.current || dragId === null) return;
      const t = posFromPoint(e.clientY);
      if (t === null) return;
      const cur = orderRef.current.indexOf(dragId);
      if (cur !== t) moveTo(cur, t);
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
  }, [dragId]);

  function onDown(e: React.PointerEvent, pos: number) {
    if (solved || locked[pos]) return;
    e.preventDefault();
    draggingRef.current = true;
    setDragId(order[pos]);
    setMsg(null);
  }

  function nudge(pos: number, dir: -1 | 1) {
    if (solved || locked[pos]) return;
    let t = pos + dir;
    while (t >= 0 && t < order.length && locked[t]) t += dir;
    if (t < 0 || t >= order.length) return;
    moveTo(pos, t);
  }

  function check() {
    if (solved) return;
    const nextLocked = order.map((id, i) => correct[i] === id);
    setLocked(nextLocked);
    if (nextLocked.every(Boolean)) {
      setSolved(true);
      setShowYears(true);
      setMsg("Pravilno — najstarejše je zgoraj.");
      onSolved();
    } else {
      setMsg("Še ne. Pravilne kartice smo zaklenili.");
    }
  }

  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        ▲ najstarejše
      </div>
      <div className="mt-1 space-y-1.5 touch-none select-none">
        {order.map((id, pos) => {
          const card = CARDS.find((c) => c.id === id)!;
          const isLocked = locked[pos];
          const isDragging = dragId === id;
          return (
            <div
              key={id}
              ref={(el) => {
                rowRefs.current[pos] = el;
              }}
              onPointerDown={(e) => onDown(e, pos)}
              className={`flex items-center gap-2 border p-2.5 ${isDragging ? "opacity-50" : ""}`}
              style={{
                borderColor: isLocked ? color : "var(--border)",
                backgroundColor: isLocked
                  ? `color-mix(in oklab, ${color} 8%, var(--card))`
                  : "var(--card)",
                borderRadius: "var(--r-card)",
                cursor: isLocked || solved ? "default" : "grab",
              }}
            >
              <div
                className="grid size-7 shrink-0 place-items-center text-xs font-extrabold"
                style={{
                  backgroundColor: isLocked ? color : "transparent",
                  color: isLocked ? "white" : "var(--muted-foreground)",
                  borderRadius: "var(--r-cell)",
                }}
              >
                {isLocked ? "✓" : pos + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-bold leading-tight">{card.label}</div>
                {showYears && (
                  <span
                    className="mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: color }}
                  >
                    {card.year}
                  </span>
                )}
              </div>
              {!solved && !isLocked && (
                <div className="flex flex-col">
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={() => nudge(pos, -1)}
                    aria-label="Premakni gor"
                    className="grid h-5 w-11 place-items-center text-muted-foreground/70"
                  >
                    ▲
                  </button>
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={() => nudge(pos, 1)}
                    aria-label="Premakni dol"
                    className="grid h-5 w-11 place-items-center text-muted-foreground/70"
                  >
                    ▼
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        ▼ najnovejše
      </div>
      <div
        className="mt-3 min-h-[1.25rem] text-center text-xs text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {msg ?? "Vleci kartice v pravilni vrstni red."}
      </div>
      <button
        onClick={check}
        disabled={solved}
        className="mt-2 w-full h-12 text-sm font-bold text-white disabled:opacity-40"
        style={{ backgroundColor: color, borderRadius: "var(--r-btn)" }}
      >
        Preveri
      </button>
    </div>
  );
}
