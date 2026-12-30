import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { Button } from "@/components/ui/button";
import { formatDateGenitive, puzzleNumber } from "@/lib/time";
import { useEffect, type ReactNode } from "react";
import { prepareGameAssets } from "@/lib/game-assets";
import { ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { getGame } from "@/lib/game-config";

const GAME_FACTS: Partial<Record<GameMeta["key"], string>> = {
  povezave: "16 pojmov · ~3 min",
  odmev: "5 odlomkov · ~2 min",
};

export function GameWelcome({
  game,
  date,
  number,
  editorName,
  archiveDate,
  onPlay,
  onRules,
  icon,
  fact: customFact,
}: {
  game: Omit<GameMeta, "key"> & { key: string };
  date: string;
  number?: number;
  editorName?: string | null;
  archiveDate?: string | null;
  onPlay: () => void;
  onRules: () => void;
  icon?: ReactNode;
  fact?: string;
}) {
  const knownGame = getGame(game.key);
  useEffect(() => {
    if (game.key !== "odmev") void prepareGameAssets();
  }, [game.key]);
  const fact =
    customFact ??
    (knownGame ? GAME_FACTS[knownGame.key] : game.key === "kraljice" ? "6 × 6" : undefined);
  // Enotna številka izdaje za vse igre (dan od zagona), kot na naslovnici.
  const editionNo = puzzleNumber(date);
  const dateLabel = formatDateGenitive(date).replace(/^./, (c) => c.toUpperCase());
  // Avtor velja le za uredniško pripravljene igre, ne za samodejno generirane.
  const showEditor = editorName && !["planinka", "flux"].includes(game.key);
  void number;
  return (
    <main
      className="flex min-h-[100dvh] flex-col px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.375rem,env(safe-area-inset-top))] text-foreground"
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >
      <div className="mx-auto flex w-full max-w-[1180px]">
        <Link
          to={archiveDate ? "/arhiv" : "/"}
          search={archiveDate ? { d: archiveDate } : {}}
          className="eyebrow text-foreground"
        >
          ← {archiveDate ? "Arhiv" : "Domov"}
        </Link>
      </div>

      <section className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center py-8 text-center">
        {icon ??
          (knownGame && (
            <GameIcon game={knownGame.key} size={96} className="shrink-0 text-foreground" />
          ))}
        <h1 className="mt-[18px] max-w-full font-serif text-[44px] font-black leading-[1.05]">
          {game.name}
        </h1>
        <p className="mt-[18px] max-w-[290px] font-serif text-xl leading-[1.3]">{game.shortHow}</p>
        <div className="mt-7 grid w-full max-w-[260px] gap-2.5">
          <Button
            size="xl"
            className={game.key !== "odmev" ? ACTION_BTN : undefined}
            onClick={onPlay}
          >
            Igraj
          </Button>
          <Button
            size="xl"
            variant="outline"
            className={game.key !== "odmev" ? ACTION_BTN_OUTLINE : undefined}
            onClick={onRules}
          >
            Pravila
          </Button>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-[560px] text-center text-[13px]">
        <p className="font-bold">
          {dateLabel} · Št. {editionNo}
        </p>
        {showEditor && <p className="mt-1">Avtor: {editorName}</p>}
        {fact && (
          <span className="mt-3 inline-block rounded-[6px] bg-card px-2.5 py-1 text-xs font-bold">
            {fact}
          </span>
        )}
      </footer>
    </main>
  );
}
