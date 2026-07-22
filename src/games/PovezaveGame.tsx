import { useEffect, useMemo, useState } from "react";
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
  const [solvedGroups, setSolvedGroups] = useState<string[]>([]);
  const [wrongShake, setWrongShake] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [revealed, setRevealed] = useState<string[]>([]); // words revealed by hint

  const wordToGroup = useMemo(() => {
    const m = new Map<string, Group>();
    for (const g of groups) for (const w of g.words) m.set(w, g);
    return m;
  }, [groups]);

  const shuffled = useMemo(() => {
    const all = groups.flatMap((g) => g.words);
    // Deterministic shuffle by group id sum so it's stable per day
    const seed = groups.map((g) => g.id).join("").length;
    const arr = [...all];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (i * seed + 7) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [groups]);

  const remainingWords = shuffled.filter(
    (w) => !solvedGroups.includes(wordToGroup.get(w)!.id),
  );

  function toggle(w: string) {
    if (solvedGroups.includes(wordToGroup.get(w)!.id)) return;
    setSelected((s) =>
      s.includes(w) ? s.filter((x) => x !== w) : s.length < 4 ? [...s, w] : s,
    );
  }

  async function submitGuess() {
    if (selected.length !== 4) return;
    const g = wordToGroup.get(selected[0])!;
    const allSame = selected.every((w) => wordToGroup.get(w)!.id === g.id);
    if (allSame) {
      const newSolved = [...solvedGroups, g.id];
      setSolvedGroups(newSolved);
      setSelected([]);
      if (newSolved.length === groups.length) {
        const r = await onSubmit({ solved: true, mistakes, hintsUsed, gaveUp: false });
        setResult(r);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongShake(true);
      setTimeout(() => setWrongShake(false), 500);
      setTimeout(() => setSelected([]), 500);
    }
  }

  function useHint() {
    if (hintsUsed >= 2) return;
    // Reveal one word of a not-yet-solved group
    const g = groups.find((gg) => !solvedGroups.includes(gg.id));
    if (!g) return;
    const w = g.words.find((ww) => !revealed.includes(ww)) ?? g.words[0];
    setRevealed((r) => [...r, w]);
    setHints((h) => h + 1);
    setPenalty((p) => p + 30_000);
  }

  async function giveUp() {
    const r = await onSubmit({ solved: false, mistakes, hintsUsed, gaveUp: true });
    setResult(r);
  }

  const orderedRemaining = remainingWords;

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={penaltyMs}
        hintsUsed={hintsUsed}
        onHint={useHint}
        onGiveUp={giveUp}
        instructions="Izberi štiri besede, ki spadajo skupaj. Vsaka barva je ena tema."
      >
        <div className="space-y-2">
          {solvedGroups.map((gid) => {
            const g = groups.find((x) => x.id === gid)!;
            return (
              <div
                key={gid}
                className="rounded-xl p-3 text-center font-bold text-white"
                style={{ backgroundColor: COLOR_MAP[g.color] ?? "var(--povezave)" }}
              >
                <div className="text-xs uppercase tracking-wider opacity-90">{g.theme}</div>
                <div className="mt-0.5 text-sm">{g.words.join(" · ")}</div>
              </div>
            );
          })}
        </div>

        <div className={`mt-3 grid grid-cols-4 gap-2 ${wrongShake ? "animate-pulse" : ""}`}>
          {orderedRemaining.map((w) => {
            const isSel = selected.includes(w);
            const isRev = revealed.includes(w);
            const g = wordToGroup.get(w)!;
            return (
              <button
                key={w}
                onClick={() => toggle(w)}
                className={`aspect-[3/2] rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-tight px-1 transition-all ${
                  isSel ? "scale-95 text-white" : "bg-muted hover:bg-accent"
                }`}
                style={{
                  backgroundColor: isSel
                    ? "hsl(220 15% 20%)"
                    : isRev
                    ? COLOR_MAP[g.color]
                    : undefined,
                  color: isSel ? "white" : isRev ? "white" : undefined,
                }}
              >
                {w}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <div>Napake: <b>{mistakes}</b></div>
          <div>{selected.length}/4 izbranih</div>
        </div>

        <button
          disabled={selected.length !== 4}
          onClick={submitGuess}
          className="mt-3 w-full rounded-full px-5 py-4 font-extrabold text-white disabled:opacity-30"
          style={{ backgroundColor: `var(--${game.color})` }}
        >
          Preveri
        </button>
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
