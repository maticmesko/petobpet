import { useCallback, useEffect, useMemo, useState } from "react";
import { ShellHint, ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { GameActionBar } from "@/components/GameActionBar";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import { Button } from "@/components/ui/button";
import {
  useGameProgress,
  useProgressAutosave,
  playerSeed,
  seededShuffle,
} from "@/lib/game-progress";
import { markStreakAction } from "@/lib/streak-client";

interface Group {
  id: string;
  theme: string;
  words: string[];
  color: string;
  difficulty: number | null;
}

const COLOR_MAP: Record<string, string> = {
  yellow: "var(--conn-yellow)",
  green: "var(--conn-green)",
  blue: "var(--conn-blue)",
  purple: "var(--conn-purple)",
};
const LEVEL_ORDER = ["yellow", "green", "blue", "purple"];

export function PovezaveGame({
  game,
  groups,
  puzzleTitle,
  onSubmit,
}: {
  game: GameMeta;
  groups: Group[];
  puzzleTitle?: string | null;
  onSubmit: (r: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }) => Promise<ResultInfo>;
}) {
  interface Saved {
    tiles: string[];
    solvedIds: string[];
    revealed: string[];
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
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedIds, setSolvedIds] = useState<string[]>(saved?.solvedIds ?? []);
  const [tiles, setTiles] = useState<string[]>(saved?.tiles ?? []);
  const [message, setMessage] = useState<{ text: string; tone: "warn" | "bad" | "ok" } | null>(
    null,
  );
  const [shake, setShake] = useState(false);
  const [popId, setPopId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [revealed, setRevealed] = useState<string[]>(saved?.revealed ?? []); // hint-revealed words
  const completion = useCompletion(game);

  const wordToGroup = useMemo(() => {
    const m = new Map<string, Group>();
    for (const g of groups) for (const w of g.words) m.set(w, g);
    return m;
  }, [groups]);

  // Premešano posebej za vsakega igralca (stabilno, dokler traja izdaja).
  useEffect(() => {
    if (saved?.tiles?.length) return;
    const all = groups.flatMap((g) => g.words);
    setTiles(seededShuffle(all, playerSeed(`povezave:${groups.map((g) => g.id).join("|")}`)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    gameOver ? null : { tiles, solvedIds, revealed, hintsUsed, penaltyMs },
    clock.elapsed,
  );

  function toggle(w: string) {
    if (locked || gameOver) return;
    setMessage(null);
    setSelected((s) => (s.includes(w) ? s.filter((x) => x !== w) : s.length < 4 ? [...s, w] : s));
  }

  function shuffleTiles() {
    if (locked) return;
    setTiles((t) => {
      const a = [...t];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    });
  }

  const submit = useCallback(async () => {
    if (selected.length !== 4 || locked || gameOver) return;
    markStreakAction("povezave");
    setLocked(true);
    const remaining = groups.filter((g) => !solvedIds.includes(g.id));
    const match = remaining.find((g) => g.words.every((w) => selected.includes(w)));

    if (match) {
      setPopId(match.id);
      await new Promise((r) => setTimeout(r, 400));
      const nextSolved = [...solvedIds, match.id];
      setSolvedIds(nextSolved);
      setTiles((t) => t.filter((w) => !match.words.includes(w)));
      setSelected([]);
      setPopId(null);
      setMessage(null);
      setLocked(false);
      if (nextSolved.length === groups.length) {
        setGameOver(true);
        progress.clear();
        const durationMs = clock.freeze();
        if (once()) {
          const r = await onSubmit({
            solved: true,
            mistakes: 0,
            hintsUsed,
            gaveUp: false,
            durationMs,
          });
          completion.finish(r);
        }
      }
      return;
    }

    // wrong — check "one away"
    const best = Math.max(
      ...remaining.map((g) => g.words.filter((w) => selected.includes(w)).length),
    );
    setShake(true);
    await new Promise((r) => setTimeout(r, 500));
    setShake(false);
    if (best === 3) setMessage({ text: "Ena beseda ni prava!", tone: "warn" });
    else setMessage({ text: "Ni pravilno.", tone: "bad" });

    setSelected([]);
    setLocked(false);
  }, [selected, locked, gameOver, groups, solvedIds, hintsUsed, onSubmit, clock, once]);

  async function useHint() {
    if (gameOver || locked) return;
    // Namig nadaljuje TRENUTNO stanje: najprej skupina, ki jo igralec že sestavlja
    // (izbrane besede ali že razkrite), šele nato najlažja nerešena.
    const unsolved = groups.filter((g) => !solvedIds.includes(g.id));
    const scored = unsolved
      .map((g) => ({
        g,
        selectedHits: g.words.filter((ww) => selected.includes(ww)).length,
        revealedHits: g.words.filter((ww) => revealed.includes(ww)).length,
      }))
      .filter(({ g, revealedHits }) => revealedHits < g.words.length)
      .sort(
        (a, b) =>
          b.selectedHits - a.selectedHits ||
          b.revealedHits - a.revealedHits ||
          LEVEL_ORDER.indexOf(a.g.color) - LEVEL_ORDER.indexOf(b.g.color),
      );
    const g = scored[0]?.g;
    if (!g) return;
    // Če v skupini še ni nič razkritega, pokažemo dve besedi, sicer eno dodatno.
    const alreadyRevealed = scored[0].revealedHits;
    const take = alreadyRevealed === 0 && scored[0].selectedHits === 0 ? 2 : 1;
    const fresh = g.words.filter((ww) => !revealed.includes(ww)).slice(0, take);
    if (fresh.length === 0) return;
    const nextRevealed = [...revealed, ...fresh];

    setRevealed(nextRevealed);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
    setMessage({
      text:
        fresh.length > 1
          ? `Ti dve sodita skupaj: ${fresh.join(" · ")}`
          : `Sem sodi še: ${fresh.join(" · ")}`,
      tone: "ok",
    });

    // Ko so razkrite vse štiri, se skupina zaklene sama.
    const allRevealed = g.words.every((ww) => nextRevealed.includes(ww));
    if (allRevealed) {
      setLocked(true);
      setPopId(g.id);
      await new Promise((r) => setTimeout(r, 400));
      const nextSolved = [...solvedIds, g.id];
      setSolvedIds(nextSolved);
      setTiles((t) => t.filter((ww) => !g.words.includes(ww)));
      setRevealed((r) => r.filter((ww) => !g.words.includes(ww)));
      setSelected((s) => s.filter((ww) => !g.words.includes(ww)));
      setPopId(null);
      setLocked(false);
      if (nextSolved.length === groups.length) {
        setGameOver(true);
        progress.clear();
        const durationMs = clock.freeze();
        if (once()) {
          const res = await onSubmit({
            solved: true,
            mistakes: 0,
            hintsUsed: hintsUsed + 1,
            gaveUp: false,
            durationMs,
          });
          completion.finish(res);
        }
      }
    }
  }

  /** Izpolni ploščo z rešitvijo (brez shranjevanja rezultata). */
  function applySolution() {
    const rest = groups.filter((g) => !solvedIds.includes(g.id));
    setSolvedIds([...solvedIds, ...rest.map((g) => g.id)]);
    setTiles([]);
    setGameOver(true);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) applySolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solutionView]);

  async function reveal() {
    if (gameOver) return;
    applySolution();
    progress.clear();
    const durationMs = clock.freeze();
    if (!once()) return;
    const r = await onSubmit({ solved: false, mistakes: 0, hintsUsed, gaveUp: true, durationMs });
    completion.finish(r);
  }

  const sortedSolved = [...solvedIds]
    .flatMap((id) => {
      const group = groups.find((g) => g.id === id);
      return group ? [group] : [];
    })
    .sort((a, b) => LEVEL_ORDER.indexOf(a.color) - LEVEL_ORDER.indexOf(b.color));

  /** Velikost glede na najdaljšo neprekinjeno besedo, da se nikoli ne odreže. */
  function fontFor(w: string) {
    const n = Math.max(...w.split(/\s+/).map((p) => p.length));
    if (n <= 5) return "clamp(13px, 3.9vw, 16px)";
    if (n <= 7) return "clamp(12px, 3.5vw, 15px)";
    if (n <= 8) return "clamp(11px, 3.1vw, 14px)";
    if (n <= 10) return "clamp(9.5px, 2.75vw, 14px)";
    return "clamp(8.5px, 2.4vw, 13px)";
  }
  function trackFor(w: string) {
    const n = Math.max(...w.split(/\s+/).map((p) => p.length));
    return n >= 8 ? "-0.025em" : "0";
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
        puzzleTitle={puzzleTitle ?? undefined}
      >
        {sortedSolved.length > 0 && (
          <div className="mx-auto w-full max-w-[600px] space-y-[7px]">
            {sortedSolved.map((g, i) => (
              <div
                key={g.id}
                className="grid h-20 place-content-center px-3 text-center text-conn-ink motion-safe:animate-[t5in_0.35s_ease_both]"
                style={{
                  backgroundColor: COLOR_MAP[g.color] ?? "var(--povezave)",
                  animationDelay: `${i * 0.05}s`,
                  borderRadius: "10px",
                }}
              >
                <div className="text-[13px] font-extrabold uppercase tracking-normal">
                  {g.theme}
                </div>
                <div className="mt-1 text-[13px] font-bold">{g.words.join(" · ")}</div>
              </div>
            ))}
          </div>
        )}

        {tiles.length > 0 && (
          <div className="mx-auto mt-[7px] grid w-full max-w-[600px] grid-cols-4 gap-[7px]">
            {tiles.map((w) => {
              const isSel = selected.includes(w);
              const isPop = popId !== null && wordToGroup.get(w)?.id === popId;
              const isRev = revealed.includes(w);
              const g = wordToGroup.get(w);
              if (!g) return null;
              const bg = isPop
                ? COLOR_MAP[g.color]
                : isSel
                  ? "var(--foreground)"
                  : isRev
                    ? COLOR_MAP[g.color]
                    : "var(--tile)";
              return (
                <button
                  key={w}
                  onClick={() => toggle(w)}
                  aria-pressed={isSel}
                  className={`grid h-20 min-w-0 place-items-center overflow-hidden rounded-[10px] px-1 text-center font-bold uppercase leading-tight tracking-normal transition-[background-color,color] duration-100 ${
                    isSel && shake ? "motion-safe:animate-[shk_0.5s_ease]" : ""
                  }`}
                  style={{
                    fontSize: fontFor(w),
                    backgroundColor: bg,
                    color: isPop
                      ? "var(--conn-ink)"
                      : isSel
                        ? "var(--primary-foreground)"
                        : isRev
                          ? "var(--conn-ink)"
                          : "var(--foreground)",
                  }}
                >
                  {w}
                </button>
              );
            })}
          </div>
        )}

        <div
          className="mt-3 flex min-h-6 items-center justify-center"
          role="status"
          aria-live="polite"
        >
          {message && (
            <span
              className="rounded-[var(--r-sm)] px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor:
                  message.tone === "ok"
                    ? "var(--muted)"
                    : message.tone === "warn"
                      ? "hsl(45 80% 90%)"
                      : "hsl(0 70% 92%)",
                color:
                  message.tone === "ok"
                    ? "var(--foreground)"
                    : message.tone === "warn"
                      ? "hsl(35 80% 25%)"
                      : "hsl(0 70% 30%)",
              }}
            >
              {message.text}
            </span>
          )}
        </div>

        <GameActionBar
          hint={
            gameOver
              ? undefined
              : selected.length > 0
                ? `Izbrane ${selected.length} od 4`
                : "Izberi štiri besede iz iste skupine."
          }
        >
          <div className="grid grid-cols-[1fr_1fr_1fr_1.25fr] gap-2">
            <Button
              variant="outline"
              size="xl"
              onClick={shuffleTiles}
              disabled={locked || gameOver}
              className={ACTION_BTN_OUTLINE}
            >
              Premešaj
            </Button>
            <Button
              variant="outline"
              size="xl"
              onClick={() => setSelected([])}
              disabled={locked || gameOver || selected.length === 0}
              className={ACTION_BTN_OUTLINE}
            >
              Počisti
            </Button>
            <ShellHint disabled={locked || gameOver} />
            <Button
              size="xl"
              onClick={submit}
              disabled={selected.length !== 4 || locked || gameOver}
              className={`${ACTION_BTN} disabled:bg-background`}
            >
              Potrdi
            </Button>
          </div>
        </GameActionBar>
      </GameShell>
      {completion.node}
    </>
  );
}
