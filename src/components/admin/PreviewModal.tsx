import { useState } from "react";
import { getGame, type GameKey } from "@/lib/game-config";
import { PovezaveGame } from "@/games/PovezaveGame";
import { CasovnicaGame } from "@/games/CasovnicaGame";
import { VijugaGame } from "@/games/VijugaGame";
import type { ResultInfo } from "@/components/ResultModal";

type PreviewData =
  | { kind: "povezave"; groups: { name: string; level: number; words: string[] }[] }
  | {
      kind: "casovnica";
      theme: string;
      icon?: string;
      items: { text: string; year: number; yearLabel?: string; fact?: string }[];
    }
  | {
      kind: "vijuga";
      theme: string;
      grid: string[];
      words: { word: string; path: [number, number][] }[];
    };

const LEVEL_TO_COLOR = ["yellow", "green", "blue", "purple"] as const;

export function PreviewModal({ data, onClose }: { data: PreviewData; onClose: () => void }) {
  const [startedAt] = useState(() => Date.now());
  const gameKey: GameKey = data.kind;
  const game = getGame(gameKey);
  if (!game) return null;

  const handleSubmit = async (input: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
  }): Promise<ResultInfo> => {
    const totalMs = Date.now() - startedAt + input.hintsUsed * 30_000;
    return {
      solved: input.solved,
      gaveUp: input.gaveUp,
      totalMs,
      hintsUsed: input.hintsUsed,
      mistakes: input.mistakes,
      praise: "PREDOGLED — rezultat ni shranjen.",
    };
  };

  let inner: React.ReactNode = null;
  if (data.kind === "povezave") {
    const groups = data.groups.map((g, i) => ({
      id: `preview:${i}`,
      theme: g.name,
      words: g.words,
      color: LEVEL_TO_COLOR[g.level] ?? "yellow",
      difficulty: g.level,
    }));
    inner = <PovezaveGame game={game} groups={groups} onSubmit={handleSubmit} />;
  } else if (data.kind === "casovnica") {
    const items = data.items.map((it, i) => ({
      id: `preview:${i}`,
      label: it.text,
      year: it.year,
      category: data.theme,
      fact: it.fact ?? null,
    }));
    inner = <CasovnicaGame game={game} items={items} onSubmit={handleSubmit} />;
  } else {
    inner = (
      <VijugaGame
        game={game}
        theme={data.theme}
        grid={data.grid}
        words={data.words}
        onSubmit={handleSubmit}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="bg-amber-500 text-black text-xs font-bold py-1 px-3 flex items-center justify-between">
        <span>PREDOGLED — brez shranjevanja</span>
        <button onClick={onClose} className="underline">
          Zapri
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">{inner}</div>
    </div>
  );
}
