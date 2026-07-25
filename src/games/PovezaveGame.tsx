import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { GameActionBar } from "@/components/GameActionBar";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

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
const MAX_MISTAKES = 4;

export function PovezaveGame({
  game,
  groups,
  puzzleTitle,
  onSubmit,
}: {
  game: GameMeta;
  groups: Group[];
  puzzleTitle?: string | null;
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const [startedAt] = useState(() => Date.now());
  const [penaltyMs, setPenalty] = useState(0);
  const [hintsUsed, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [tiles, setTiles] = useState<string[]>([]);
  const [message, setMessage] = useState<{ text: string; tone: "warn" | "bad" | "ok" } | null>(null);
  const [shake, setShake] = useState(false);
  const [popId, setPopId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]); // hint-revealed words
  const [result, setResult] = useState<ResultInfo | null>(null);

  const wordToGroup = useMemo(() => {
    const m = new Map<string, Group>();
    for (const g of groups) for (const w of g.words) m.set(w, g);
    return m;
  }, [groups]);

  // stable shuffle per day
  useEffect(() => {
    const all = groups.flatMap((g) => g.words);
    const seed = groups.map((g) => g.id).join("").length + 7;
    for (let i = all.length - 1; i > 0; i--) {
      const j = (i * seed + 13) % (i + 1);
      [all[i], all[j]] = [all[j], all[i]];
    }
    setTiles(all);
  }, [groups]);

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
        const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false });
        setTimeout(() => setResult(r), 1600);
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
  }, [selected, locked, gameOver, groups, solvedIds, mistakes, hintsUsed, onSubmit]);

  async function useHint() {
    if (gameOver || locked) return;
    // Pick current group: easiest color first among unsolved
    const unsolved = groups
      .filter((g) => !solvedIds.includes(g.id))
      .sort((a, b) => LEVEL_ORDER.indexOf(a.color) - LEVEL_ORDER.indexOf(b.color));
    const g = unsolved[0];
    if (!g) return;
    const w = g.words.find((ww) => !revealed.includes(ww));
    if (!w) return;
    const nextRevealed = [...revealed, w];
    setRevealed(nextRevealed);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);

    // If all 4 words of this group are revealed → auto-solve the group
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
        const res = await onSubmit({ solved: true, mistakes, hintsUsed: hintsUsed + 1, gaveUp: false });
        setTimeout(() => setResult(res), 1600);
      }
    }
  }

  async function reveal() {
    if (gameOver) return;
    const rest = groups.filter((g) => !solvedIds.includes(g.id));
    setSolvedIds([...solvedIds, ...rest.map((g) => g.id)]);
    setTiles([]);
    setGameOver(true);
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true });
    setResult(r);
  }

  const sortedSolved = [...solvedIds]
    .map((id) => groups.find((g) => g.id === id)!)
    .sort((a, b) => LEVEL_ORDER.indexOf(a.color) - LEVEL_ORDER.indexOf(b.color));

  const won = solvedIds.length === groups.length && mistakes < MAX_MISTAKES;
  const color = `var(--${game.color})`;

  function fontFor(w: string) {
    if (w.length <= 4) return "0.95rem";
    if (w.length <= 6) return "0.85rem";
    if (w.length <= 8) return "0.75rem";
    if (w.length <= 10) return "0.65rem";
    return "0.6rem";
  }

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
          <div className={`mt-2 grid grid-cols-4 gap-1.5`}>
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
                  className={`grid aspect-[3/2] place-items-center px-1 text-center font-extrabold uppercase leading-tight transition-transform ${
                    isSel ? "scale-95" : ""
                  } ${isSel && shake ? "animate-[shk_0.5s_ease]" : ""}`}
                  style={{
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

        <div className="mt-3 flex min-h-6 items-center justify-center">
          {message && (
            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor:
                  message.tone === "warn" ? "hsl(45 80% 90%)" : "hsl(0 70% 92%)",
                color: message.tone === "warn" ? "hsl(35 80% 25%)" : "hsl(0 70% 30%)",
              }}
            >
              {message.text}
            </span>
          )}
        </div>

        {gameOver && (
          <div
            className="mt-3 rounded-2xl p-4 text-center text-white"
            style={{
              background: won
                ? "linear-gradient(160deg, hsl(150 40% 30%), hsl(150 40% 20%))"
                : "linear-gradient(160deg, hsl(0 30% 35%), hsl(0 30% 22%))",
            }}
          >
            <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">
              {won ? "Uganka rešena" : "Konec igre"}
            </div>
            <div className="mt-1 text-2xl tracking-widest">
              {sortedSolved.map((g) => ({ yellow: "🟨", green: "🟩", blue: "🟦", purple: "🟪" }[g.color] ?? "⬜")).join("")}
            </div>
          </div>
        )}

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
              className="h-14 md:h-16 rounded-2xl border-[1.5px] border-foreground bg-card text-[15px] md:text-base font-bold disabled:opacity-50 disabled:border-foreground/30 disabled:text-foreground/50"
            >
              Premešaj
            </button>
            <button
              onClick={() => setSelected([])}
              disabled={locked || gameOver || selected.length === 0}
              className="h-14 md:h-16 rounded-2xl border-[1.5px] border-foreground bg-card text-[15px] md:text-base font-bold disabled:opacity-50 disabled:border-foreground/30 disabled:text-foreground/50"
            >
              Počisti
            </button>
            <button
              onClick={submit}
              disabled={selected.length !== 4 || locked || gameOver}
              className="col-span-2 h-14 md:h-16 rounded-2xl text-[16px] md:text-lg font-bold text-white disabled:opacity-50 disabled:bg-muted disabled:text-foreground/60"
              style={{ backgroundColor: selected.length === 4 && !locked && !gameOver ? color : undefined }}
            >
              Potrdi
            </button>
          </div>
        </GameActionBar>

        <style>{`@keyframes shk{0%,100%{transform:translateX(0) scale(.95)}20%{transform:translateX(-6px) scale(.95)}45%{transform:translateX(6px) scale(.95)}70%{transform:translateX(-4px) scale(.95)}}@keyframes groupPop{0%{transform:scale(.6) translateY(20px);opacity:0}60%{transform:scale(1.05) translateY(-2px);opacity:1}100%{transform:scale(1) translateY(0);opacity:1}}`}</style>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
