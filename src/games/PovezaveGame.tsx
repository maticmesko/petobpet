import { useCallback, useEffect, useMemo, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { GameActionBar } from "@/components/GameActionBar";
import { useGameViewport } from "@/lib/game-viewport";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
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
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean; durationMs: number }) => Promise<ResultInfo>;
}) {
  interface Saved {
    tiles: string[];
    solvedIds: string[];
    revealed: string[];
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
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedIds, setSolvedIds] = useState<string[]>(saved?.solvedIds ?? []);
  const [tiles, setTiles] = useState<string[]>(saved?.tiles ?? []);
  const [message, setMessage] = useState<{ text: string; tone: "warn" | "bad" | "ok" } | null>(null);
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
    gameOver ? null : { tiles, solvedIds, revealed, hintsUsed, penaltyMs, mistakes },
    clock.elapsed,
  );


  function toggle(w: string) {
    if (locked || gameOver) return;
    setMessage(null);
    setSelected((s) =>
      s.includes(w) ? s.filter((x) => x !== w) : s.length < 4 ? [...s, w] : s,
    );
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
          const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false, durationMs });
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
    const nm = mistakes + 1;
    setMistakes(nm);
    if (best === 3) setMessage({ text: "Ena beseda ni prava!", tone: "warn" });
    else setMessage({ text: "Ni pravilno.", tone: "bad" });

    setSelected([]);
    setLocked(false);
  }, [selected, locked, gameOver, groups, solvedIds, mistakes, hintsUsed, onSubmit, clock, once]);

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
          const res = await onSubmit({ solved: true, mistakes, hintsUsed: hintsUsed + 1, gaveUp: false, durationMs });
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
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true, durationMs });
    completion.finish(r);
  }

  const sortedSolved = [...solvedIds]
    .map((id) => groups.find((g) => g.id === id)!)
    .sort((a, b) => LEVEL_ORDER.indexOf(a.color) - LEVEL_ORDER.indexOf(b.color));

  const color = `var(--${game.color})`;
  const { height: boardHeight, width: boardWidth, short } = useGameViewport();

  // Mreža zapolni razpoložljivo površino: omejimo jo s širino IN višino,
  // da so ploščice na velikih zaslonih res velike, na mobilnih pa brez praznin.
  const rows = Math.max(1, Math.ceil(tiles.length / 4));
  const GAP = 6;
  // Na položnih zaslonih (tablica v landscape) je višina ozko grlo — rezerviramo
  // manj prostora za pomožne elemente, da so ploščice čim večje.
  const solvedReserve = short
    ? sortedSolved.length * 44 + 44
    : sortedSolved.length * 58 + 92;
  const availH = Math.max(0, boardHeight - solvedReserve);
  const byWidth = boardWidth > 0 ? boardWidth : 360;
  const byHeight =
    availH > 0 ? ((availH - (rows - 1) * GAP) / rows) * 1.5 * 4 + 3 * GAP : byWidth;
  const gridWidth = Math.max(240, Math.min(byWidth, byHeight));
  const tileW = (gridWidth - 3 * GAP) / 4;
  // Višina ploščice: privzeto 3:2, a na ozkih zaslonih zapolni razpoložljivo
  // višino, da mreža ne pusti velike prazne površine.
  const tileH = Math.round(
    Math.max(tileW / 1.5, Math.min(tileW * 1.55, (availH - (rows - 1) * GAP) / rows)),
  );

  function fontFor(w: string) {
    const byLen = (tileW - 16) / (Math.max(3, w.length) * 0.85);
    return `${Math.round(Math.max(11, Math.min(tileW * 0.17, byLen)))}px`;
  }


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
      >
        {sortedSolved.length > 0 && (
          <div className="space-y-1.5">
            {sortedSolved.map((g, i) => (
              <div
                key={g.id}
                className="px-3 py-2 text-center text-white animate-[groupPop_0.6s_cubic-bezier(0.34,1.56,0.64,1)_both]"
                style={{
                  backgroundColor: COLOR_MAP[g.color] ?? color,
                  animationDelay: `${i * 0.08}s`,
                  borderRadius: "var(--r-card)",
                }}
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wider">{g.theme}</div>
                <div className="mt-0.5 text-xs font-semibold opacity-90">{g.words.join(" · ")}</div>
              </div>
            ))}
          </div>
        )}

        {tiles.length > 0 && (
          <div
            className="mx-auto mt-2 grid grid-cols-4"
            style={{ width: gridWidth, maxWidth: "100%", gap: GAP }}
          >
            {tiles.map((w) => {
              const isSel = selected.includes(w);
              const isPop = popId !== null && wordToGroup.get(w)?.id === popId;
              const isRev = revealed.includes(w);
              const g = wordToGroup.get(w)!;
              const bg = isPop
                ? COLOR_MAP[g.color]
                : isSel
                ? "hsl(220 15% 20%)"
                : isRev
                ? COLOR_MAP[g.color]
                : "var(--muted)";
              return (
                <button
                  key={w}
                  onClick={() => toggle(w)}
                  className={`grid place-items-center px-1 text-center font-extrabold uppercase leading-tight transition-transform ${
                    isSel ? "scale-95" : ""
                  } ${isSel && shake ? "animate-[shk_0.5s_ease]" : ""}`}
                  style={{
                    height: tileH,
                    fontSize: fontFor(w),
                    backgroundColor: bg,
                    color: isSel || isPop || isRev ? "white" : "var(--foreground)",
                    borderRadius: "var(--r-cell)",
                  }}
                >
                  {w}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex min-h-6 items-center justify-center">
          {message && (
            <span
              className="rounded-[var(--r-sm)] px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor:
                  message.tone === "ok" ? "var(--muted)" : message.tone === "warn" ? "hsl(45 80% 90%)" : "hsl(0 70% 92%)",
                color:
                  message.tone === "ok" ? "var(--foreground)" : message.tone === "warn" ? "hsl(35 80% 25%)" : "hsl(0 70% 30%)",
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
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={shuffleTiles}
              disabled={locked || gameOver}
              className="h-14 md:h-16 rounded-[var(--r-btn)] border border-border bg-card text-[15px] md:text-base font-bold disabled:opacity-50 disabled:border-border disabled:text-foreground/50"
            >
              Premešaj
            </button>
            <button
              onClick={() => setSelected([])}
              disabled={locked || gameOver || selected.length === 0}
              className="h-14 md:h-16 rounded-[var(--r-btn)] border border-border bg-card text-[15px] md:text-base font-bold disabled:opacity-50 disabled:border-border disabled:text-foreground/50"
            >
              Počisti
            </button>
            <button
              onClick={submit}
              disabled={selected.length !== 4 || locked || gameOver}
              className="col-span-2 h-14 md:h-16 rounded-[var(--r-btn)] text-[16px] md:text-lg font-bold text-white disabled:opacity-50 disabled:bg-muted disabled:text-foreground/60"
              style={{ backgroundColor: selected.length === 4 && !locked && !gameOver ? color : undefined }}
            >
              Potrdi
            </button>
          </div>
        </GameActionBar>

        <style>{`@keyframes shk{0%,100%{transform:translateX(0) scale(.95)}20%{transform:translateX(-6px) scale(.95)}45%{transform:translateX(6px) scale(.95)}70%{transform:translateX(-4px) scale(.95)}}@keyframes groupPop{0%{transform:scale(.6) translateY(20px);opacity:0}60%{transform:scale(1.05) translateY(-2px);opacity:1}100%{transform:scale(1) translateY(0);opacity:1}}`}</style>
      </GameShell>
      {completion.node}
    </>
  );
}
