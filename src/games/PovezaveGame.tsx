import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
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
  onSubmit,
}: {
  game: GameMeta;
  groups: Group[];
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
        setResult(r);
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

    if (nm >= MAX_MISTAKES) {
      // reveal all remaining
      const rest = groups.filter((g) => !solvedIds.includes(g.id));
      setSolvedIds([...solvedIds, ...rest.map((g) => g.id)]);
      setTiles([]);
      setGameOver(true);
      setMessage({ text: "Uganka ostaja nerešena.", tone: "bad" });
      const r = await onSubmit({ solved: false, mistakes: nm, hintsUsed, gaveUp: false });
      setResult(r);
    }
    setSelected([]);
    setLocked(false);
  }, [selected, locked, gameOver, groups, solvedIds, mistakes, hintsUsed, onSubmit]);

  function useHint() {
    if (hintsUsed >= 2 || gameOver) return;
    const g = groups.find((gg) => !solvedIds.includes(gg.id));
    if (!g) return;
    const w = g.words.find((ww) => !revealed.includes(ww)) ?? g.words[0];
    setRevealed((r) => [...r, w]);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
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
        instructions="Poišči štiri skupine po štiri besede s skupno temo. Nekatere besede so pasti — sodijo na videz v dve skupini."
      >
        {sortedSolved.length > 0 && (
          <div className="space-y-1.5">
            {sortedSolved.map((g) => (
              <div
                key={g.id}
                className="rounded-xl px-3 py-2 text-center text-white"
                style={{ backgroundColor: COLOR_MAP[g.color] ?? color }}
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
                  className={`grid aspect-[3/2] place-items-center rounded-lg px-1 text-center font-extrabold uppercase leading-tight transition-transform ${
                    isSel ? "scale-95" : ""
                  } ${isSel && shake ? "animate-[shk_0.5s_ease]" : ""}`}
                  style={{
                    fontSize: fontFor(w),
                    backgroundColor: bg,
                    color: isSel || isPop || isRev ? "white" : "var(--foreground)",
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

        {!gameOver && (
          <div className="mt-1 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>Napake:</span>
            <span className="flex gap-1">
              {Array.from({ length: MAX_MISTAKES }, (_, i) => (
                <span
                  key={i}
                  className="block size-2.5 rounded-full"
                  style={{ backgroundColor: i < mistakes ? "hsl(0 70% 55%)" : "var(--muted)" }}
                />
              ))}
            </span>
          </div>
        )}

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
            <div className="mt-1 text-xs opacity-90">
              {won ? `Napake: ${mistakes}/${MAX_MISTAKES}` : "Vse skupine so razkrite."}
            </div>
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <button
            onClick={shuffleTiles}
            disabled={locked || gameOver}
            className="flex-1 rounded-full border border-border bg-card px-3 py-3 text-sm font-bold disabled:opacity-40"
          >
            ⇄ Premešaj
          </button>
          <button
            onClick={() => setSelected([])}
            disabled={locked || gameOver || selected.length === 0}
            className="flex-1 rounded-full border border-border bg-card px-3 py-3 text-sm font-bold disabled:opacity-40"
          >
            Počisti
          </button>
          <button
            onClick={submit}
            disabled={selected.length !== 4 || locked || gameOver}
            className="flex-[2] rounded-full px-3 py-3 text-sm font-extrabold text-white disabled:opacity-40"
            style={{ backgroundColor: color }}
          >
            Potrdi
          </button>
        </div>

        <style>{`@keyframes shk{0%,100%{transform:translateX(0) scale(.95)}20%{transform:translateX(-6px) scale(.95)}45%{transform:translateX(6px) scale(.95)}70%{transform:translateX(-4px) scale(.95)}}`}</style>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
