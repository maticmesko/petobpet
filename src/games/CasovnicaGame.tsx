import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ShellHint, ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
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
import { Button } from "@/components/ui/button";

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
  onSubmit: (r: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }) => Promise<ResultInfo>;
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
  useEffect(() => {
    orderRef.current = order;
  }, [order]);
  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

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
    freePos.forEach((p, k) => {
      next[p] = freeItems[k];
    });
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
      setCooldownUntil(Date.now() + 5_000);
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
        <div className="flex items-center gap-1 text-[13px] font-extrabold uppercase tracking-normal text-muted-foreground">
          <ChevronUp aria-hidden className="size-4" strokeWidth={2.5} />
          Najstarejše
        </div>
        <div className={`mt-1.5 space-y-1 select-none ${solved ? "" : "touch-none"}`}>
          {order.map((itemIdx, pos) => {
            const item = items[itemIdx];
            const isLocked = locked[pos];
            const isWrong = justChecked && !isLocked && !solved;
            const isDragging = dragId === itemIdx;
            return (
              <div
                key={itemIdx}
                ref={(el) => {
                  rowRefs.current[pos] = el;
                }}
                onPointerDown={(e) => onPointerDown(e, pos)}
                className={`grid ${items.length >= 6 ? "min-h-[52px] py-1.5" : "min-h-16 py-2.5"} grid-cols-[30px_minmax(0,1fr)_40px] items-center gap-3 rounded-[var(--r-cell)] border bg-card pl-3 pr-2 transition-colors duration-200 ${
                  isLocked
                    ? "border-casovnica bg-casovnica-soft"
                    : isWrong
                      ? "border-destructive"
                      : "border-border"
                } ${isDragging ? "opacity-50" : ""} ${isWrong && shake ? "motion-safe:animate-[shk_0.5s_ease]" : ""} ${isLocked || solved ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
              >
                <div
                  className={`grid size-[30px] shrink-0 place-items-center rounded-[10px] text-[13px] font-extrabold tabular-nums ${
                    isLocked
                      ? "bg-casovnica text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isLocked ? "✓" : pos + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className={`font-sans font-bold leading-snug ${items.length >= 6 ? "text-[16px]" : "text-[17px]"}`}
                  >
                    {item.label}
                  </div>

                  {(showYears || revealedYears.includes(itemIdx)) && (
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-[12px] font-extrabold tabular-nums text-casovnica">
                        {item.year < 0 ? `${Math.abs(item.year)} pr. n. št.` : item.year}
                      </span>
                    </div>
                  )}
                  {showYears && item.fact && (
                    <div className="mt-1 text-[13px] leading-snug text-muted-foreground">
                      {item.fact}
                    </div>
                  )}
                </div>

                <div
                  className={`grid h-11 w-10 shrink-0 grid-rows-2 text-muted-foreground ${solved || isLocked ? "opacity-0" : ""}`}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    aria-label={`Premakni ${item.label} navzgor`}
                    disabled={solved || isLocked || pos === 0}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => nudge(pos, -1)}
                    className="h-[22px] w-10 rounded-none p-0 shadow-none disabled:opacity-25"
                  >
                    <ChevronUp className="size-4" strokeWidth={2.5} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    aria-label={`Premakni ${item.label} navzdol`}
                    disabled={solved || isLocked || pos === order.length - 1}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => nudge(pos, 1)}
                    className="h-[22px] w-10 rounded-none p-0 shadow-none disabled:opacity-25"
                  >
                    <ChevronDown className="size-4" strokeWidth={2.5} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex items-center gap-1 text-[13px] font-extrabold uppercase tracking-normal text-muted-foreground">
          <ChevronDown aria-hidden className="size-4" strokeWidth={2.5} />
          Najnovejše
        </div>

        <GameActionBar
          hint={
            solved
              ? "Časovnica sestavljena."
              : hintNote
                ? hintNote
                : justChecked
                  ? `Pravilno: ${lockedCount} od ${items.length}. Pravilne kartice so zaklenjene.`
                  : cooldownLeft > 0
                    ? `Premisli — znova lahko preveriš čez ${cooldownLeft} s.`
                    : "Ko si zadovoljen z vrstnim redom, preveri."
          }
        >
          <div className="grid grid-cols-[1fr_1.6fr] gap-2">
            <ShellHint disabled={solved} />
            <Button
              size="xl"
              onClick={confirm}
              disabled={solved || !dirty || cooldownLeft > 0}
              className={`${ACTION_BTN} disabled:bg-background`}
            >
              {cooldownLeft > 0 ? `Počakaj ${cooldownLeft} s` : "Preveri"}
            </Button>
          </div>
        </GameActionBar>
      </GameShell>
      {completion.node}
    </>
  );
}
