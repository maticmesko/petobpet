import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { GameActionBar } from "@/components/GameActionBar";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import {
  useGameProgress,
  useProgressAutosave,
  playerSeed,
  seededShuffle,
} from "@/lib/game-progress";
import { markStreakAction } from "@/lib/streak-client";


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
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean; durationMs: number }) => Promise<ResultInfo>;
}) {
  interface Saved {
    order: number[];
    locked: boolean[];
    revealedYears: number[];
    hintsUsed: number;
    penaltyMs: number;
    mistakes: number;
    elapsedMs?: number;
  }
  const progress = useGameProgress<Saved>();
  const saved = progress.initial;

  const clock = useActiveClock(saved?.elapsedMs ?? 0);
  const once = useOnceGuard();
  const [penaltyMs, setPenalty] = useState(saved?.penaltyMs ?? 0);
  const [hintsUsed, setHints] = useState(saved?.hintsUsed ?? 0);
  const [mistakes, setMistakes] = useState(saved?.mistakes ?? 0);
  const completion = useCompletion(game);

  // Premešano za vsakega igralca posebej (stabilno znotraj izdaje).
  const initialOrder = useMemo(() => {
    const idxs = seededShuffle(
      items.map((_, i) => i),
      playerSeed(`casovnica:${items.map((i) => i.id).join("|")}`),
    );
    if (idxs.every((v, i) => v === i)) idxs.reverse();
    return idxs;
  }, [items]);

  const correctOrder = useMemo(
    () => items.map((_, i) => i).sort((a, b) => items[a].year - items[b].year),
    [items],
  );

  const [order, setOrder] = useState<number[]>(
    saved?.order?.length === items.length ? saved.order : initialOrder,
  );
  const [locked, setLocked] = useState<boolean[]>(() =>
    saved?.locked?.length === items.length ? saved.locked : items.map(() => false),
  );
  const [justChecked, setJustChecked] = useState(false);
  const [shake, setShake] = useState(false);
  const [solved, setSolved] = useState(false);
  const [showYears, setShowYears] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  // Proti ugibanju: preveriti je mogoče šele po spremembi, po napaki pa sledi premor.
  const [dirty, setDirty] = useState(true);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [hintNote, setHintNote] = useState<string | null>(null);
  const [revealedYears, setRevealedYears] = useState<number[]>(saved?.revealedYears ?? []);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    solved ? null : { order, locked, revealedYears, hintsUsed, penaltyMs, mistakes },
    clock.elapsed,
  );

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [cooldownUntil]);
  const cooldownLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));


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
    setDirty(true);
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
    setHintNote(null);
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
    setHintNote(null);
  }

  async function confirm() {
    if (solved || !dirty || cooldownLeft > 0) return;
    markStreakAction("casovnica");
    const nextLocked = order.map((itemIdx, pos) => correctOrder[pos] === itemIdx);
    const anyWrong = nextLocked.some((v) => !v);
    setLocked(nextLocked);
    setJustChecked(true);
    setDirty(false);
    if (!anyWrong) {
      setSolved(true);
      progress.clear();
      setShowYears(true);
      const durationMs = clock.freeze();
      if (once()) {
        const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false, durationMs });
        completion.finish(r);
      }
    } else {
      setMistakes((m) => m + 1);
      setShake(true);
      setNow(Date.now());
      setCooldownUntil(Date.now() + 10_000);
      setTimeout(() => setShake(false), 500);
    }
  }

  function useHint() {
    if (solved) return;
    // Namig izhaja iz TRENUTNE postavitve: izbere kartico, ki je najbolj
    // narobe postavljena, in ne posega v tiste, ki so že na pravem mestu.
    const misplaced = order
      .map((itemIdx, pos) => ({ itemIdx, pos, targetPos: correctOrder.indexOf(itemIdx) }))
      .filter((x) => !locked[x.pos] && x.targetPos !== x.pos)
      .sort((a, b) => {
        const da = Math.abs(a.targetPos - a.pos);
        const db = Math.abs(b.targetPos - b.pos);
        // Najprej največji zamik; med enakimi tiste, ki še niso razkrite.
        const ra = revealedYears.includes(a.itemIdx) ? 1 : 0;
        const rb = revealedYears.includes(b.itemIdx) ? 1 : 0;
        return db - da || ra - rb || a.pos - b.pos;
      });
    for (const { itemIdx, pos, targetPos } of misplaced) {
      const item = items[itemIdx];
      const yearLabel = item.year < 0 ? `${Math.abs(item.year)} pr. n. št.` : String(item.year);
      const dir = targetPos < pos ? "višje (starejše)" : "nižje (novejše)";
      setRevealedYears((rs) => (rs.includes(itemIdx) ? rs : [...rs, itemIdx]));
      setHintNote(`„${item.label}" je iz leta ${yearLabel} — sodi ${dir}.`);
      setHints((h) => h + 1);
      setPenalty((p) => p + 30_000);
      return;
    }
  }

  function applySolution() {
    setOrder(correctOrder);
    setLocked(correctOrder.map(() => true));
    setSolved(true);
    setShowYears(true);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) applySolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solutionView]);

  async function reveal() {
    if (solved) return;
    applySolution();
      progress.clear();
    const durationMs = clock.freeze();
    if (!once()) return;
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true, durationMs });
    completion.finish(r);
  }

  const lockedCount = locked.filter(Boolean).length;
  const color = `var(--${game.color})`;

  const puzzleTitle = items[0]?.category ?? undefined;

  return (
    <>
      <GameShell
        game={game}
        startedAt={clock.startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        mistakes={mistakes}
        onHint={useHint}
        onGiveUp={reveal}
        puzzleTitle={puzzleTitle ?? undefined}
        freeScroll={solved || solutionView}
      >
        <div className="text-[12px] sm:text-[13px] font-bold uppercase tracking-widest text-muted-foreground">▲ najstarejše</div>
        <div className={`mt-2 space-y-2.5 select-none ${solved ? "" : "touch-none"}`}>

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
                className={`flex items-center gap-3 border p-3.5 sm:p-4 transition-all ${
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
                  className="grid size-10 sm:size-11 lg:size-12 shrink-0 place-items-center text-[17px] sm:text-[19px] lg:text-[23px] font-extrabold tabular-nums"
                  style={{
                    backgroundColor: isLocked ? color : "transparent",
                    color: isLocked ? "white" : "var(--muted-foreground)",
                    borderRadius: "var(--r-cell)",
                  }}
                >
                  {isLocked ? "✓" : pos + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-serif text-[19px] sm:text-[22px] lg:text-[27px] font-semibold leading-snug">{item.label}</div>

                  {(showYears || revealedYears.includes(itemIdx)) && (
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                      <span
                        className="rounded px-2 py-0.5 text-[14px] font-extrabold tabular-nums text-white"
                        style={{ backgroundColor: color }}
                      >
                        {item.year < 0 ? `${Math.abs(item.year)} pr. n. št.` : item.year}
                      </span>
                    </div>
                  )}
                  {showYears && item.fact && (
                    <div className="mt-1.5 text-[15px] sm:text-[16px] lg:text-[19px] leading-snug text-muted-foreground">{item.fact}</div>
                  )}
                </div>

                {!solved && !isLocked && (
                  <div
                    aria-label="Vleci"
                    className="shrink-0 grid place-items-center h-11 w-11 text-muted-foreground/70"
                    style={{ touchAction: "none" }}
                  >
                    <svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden>
                      <circle cx="4" cy="4" r="1.6"/><circle cx="12" cy="4" r="1.6"/>
                      <circle cx="4" cy="10" r="1.6"/><circle cx="12" cy="10" r="1.6"/>
                      <circle cx="4" cy="16" r="1.6"/><circle cx="12" cy="16" r="1.6"/>
                    </svg>
                  </div>
                )}
                {!solved && isLocked && <div className="shrink-0 text-sm opacity-70">🔒</div>}
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 text-[12px] sm:text-[13px] font-bold uppercase tracking-widest text-muted-foreground">▼ najnovejše</div>

        <GameActionBar
          hint={
            solved
              ? "Časovnica sestavljena."
              : hintNote
              ? hintNote
              : cooldownLeft > 0
              ? `Premisli — znova lahko preveriš čez ${cooldownLeft} s.`
              : justChecked
              ? `${lockedCount} od ${items.length} na pravem mestu.`
              : "Vleci kartice v pravilni vrstni red."
          }
        >
          <button
            onClick={confirm}
            disabled={solved || !dirty || cooldownLeft > 0}
            className="w-full h-14 md:h-16 rounded-[var(--r-btn)] text-[16px] md:text-lg font-bold text-white disabled:opacity-40 disabled:bg-muted disabled:text-foreground/60"
            style={{ backgroundColor: solved || !dirty || cooldownLeft > 0 ? undefined : color }}
          >
            {cooldownLeft > 0 ? `Počakaj ${cooldownLeft} s` : "Potrdi razporeditev"}
          </button>
        </GameActionBar>

        <style>{`@keyframes shk{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}45%{transform:translateX(6px)}70%{transform:translateX(-4px)}}`}</style>
      </GameShell>
      {completion.node}
    </>
  );
}
