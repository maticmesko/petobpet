import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  loadRecentArchiveGames,
  subscribeArchiveProgress,
  type RecentArchiveGame,
} from "@/lib/archive-progress";
import { getGame, type GameKey } from "@/lib/game-config";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { GameIcon } from "@/components/icons/GameIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";

const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function shortDate(date: string): string {
  return `${Number(date.slice(8))}. ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

export function HomeArchiveSections({ today }: { today: string; playerId?: string }) {
  const latestPast = shift(today, -1);
  const [recent, setRecent] = useState<RecentArchiveGame[]>([]);

  useEffect(() => {
    const refresh = () => setRecent(loadRecentArchiveGames().slice(0, 5));
    refresh();
    return subscribeArchiveProgress(refresh);
  }, []);

  if (recent.length === 0) return null;

  return (
    <section className="mt-8 border-t border-foreground pt-5" aria-labelledby="previous-editions-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted-foreground">Kadarkoli za vajo</p>
          <h2 id="previous-editions-title" className="mt-1 font-serif text-2xl sm:text-3xl font-black leading-none">
            Nadaljuj igre
          </h2>
        </div>
        <Link to="/arhiv" search={{ d: latestPast }} className="eyebrow whitespace-nowrap border-b border-foreground">
          Vse izdaje ›
        </Link>
      </div>

      <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 py-4 md:-mx-8 md:px-8">
        {recent.map((item) => (
          <ContinueCard key={`${item.date}:${item.gameKey}`} item={item} />
        ))}
      </div>
    </section>
  );
}

function ContinueCard({ item }: { item: RecentArchiveGame }) {
  const crosswordVariant = isCrosswordVariant(item.gameKey) ? item.gameKey : null;
  const game = crosswordVariant ? null : getGame(item.gameKey);
  if (!crosswordVariant && !game) return null;
  const name = crosswordVariant ? CROSSWORDS[crosswordVariant].name : game?.name;
  const color = crosswordVariant ? CROSSWORDS[crosswordVariant].color : game?.color;
  const content = (
    <>
      <span className="h-1 w-10 rounded-full" style={{ backgroundColor: `var(--${color})` }} />
      <div className="mt-4 flex items-center gap-3">
        {crosswordVariant ? (
          <CrosswordIcon variant={crosswordVariant} size={34} className="shrink-0 text-foreground" />
        ) : (
          <GameIcon game={item.gameKey as GameKey} size={34} className="shrink-0 text-foreground" />
        )}
        <div className="min-w-0">
          <h3 className="truncate font-serif text-xl font-black leading-none">{name}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{shortDate(item.date)} · Nadaljuj ›</p>
        </div>
      </div>
    </>
  );
  const className = "t5-continue-card min-w-[15rem] snap-start rounded-[var(--r-card)] border border-border bg-card p-4";
  return crosswordVariant ? (
    <Link to="/krizanka/$variant" params={{ variant: crosswordVariant }} search={{ d: item.date }} className={className}>
      {content}
    </Link>
  ) : (
    <Link to="/igra/$game" params={{ game: item.gameKey }} search={{ d: item.date }} className={className}>
      {content}
    </Link>
  );
}
