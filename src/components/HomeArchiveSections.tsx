import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { getArchiveRange, type ArchiveDay } from "@/lib/archive.functions";
import {
  loadArchiveProgress,
  loadRecentArchiveGames,
  subscribeArchiveProgress,
  type RecentArchiveGame,
} from "@/lib/archive-progress";
import { getGame, type GameKey } from "@/lib/game-config";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { GameIcon } from "@/components/icons/GameIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { Button } from "@/components/ui/button";

const WEEKDAYS = ["P", "T", "S", "Č", "P", "S", "N"];
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function weekStart(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return shift(date, -((weekday + 6) % 7));
}

function shortDate(date: string): string {
  return `${Number(date.slice(8))}. ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

export function HomeArchiveSections({ today, playerId }: { today: string; playerId: string }) {
  const latestPast = shift(today, -1);
  const [anchor, setAnchor] = useState(latestPast);
  const [recent, setRecent] = useState<RecentArchiveGame[]>([]);
  const [localDone, setLocalDone] = useState<Record<string, string[]>>({});
  const start = weekStart(anchor);
  const end = shift(start, 6);

  useEffect(() => {
    const refresh = () => {
      setRecent(loadRecentArchiveGames());
      setLocalDone(loadArchiveProgress());
    };
    refresh();
    return subscribeArchiveProgress(refresh);
  }, []);

  const week = useQuery({
    queryKey: ["home-archive-week", start, playerId],
    queryFn: () => getArchiveRange({ data: { playerId: playerId || undefined, from: start, to: end } }),
    staleTime: 60_000,
  });
  const days = week.data?.days ?? [];
  const dayByDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
  const firstDate = week.data?.firstDate ?? null;
  const canBack = !firstDate || shift(start, -1) >= firstDate;
  const canForward = end < latestPast;

  function progress(day: ArchiveDay | undefined) {
    if (!day) return { full: false, partial: false };
    const done = new Set([...(day.solved ?? []), ...(localDone[day.date] ?? [])]);
    const daily = day.games.filter((game) => game.kind === "daily");
    const solved = daily.filter((game) => done.has(game.key)).length;
    return { full: daily.length > 0 && solved === daily.length, partial: solved > 0 && solved < daily.length };
  }

  return (
    <>
      <section className="mt-8 border-t border-b border-foreground py-5" aria-labelledby="previous-editions-title">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-muted-foreground">Kadarkoli za vajo</p>
            <h2 id="previous-editions-title" className="mt-1 font-serif text-2xl sm:text-3xl font-black leading-none">
              Prejšnje izdaje
            </h2>
          </div>
          <Link to="/arhiv" search={{ d: latestPast }} className="eyebrow whitespace-nowrap border-b border-foreground">
            Vse izdaje ›
          </Link>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => canBack && setAnchor(shift(anchor, -7))}
            disabled={!canBack}
            className="shrink-0 rounded-[var(--r-sm)] text-xl disabled:opacity-25"
            aria-label="Prejšnji teden"
          >
            ‹
          </Button>
          <div className="grid min-w-0 flex-1 grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, i) => shift(start, i)).map((date, i) => {
              const day = dayByDate.get(date);
              const unavailable = date >= today || !day?.hasEdition;
              const state = progress(day);
              return unavailable ? (
                <span key={date} className="flex min-h-14 flex-col items-center justify-center rounded-[var(--r-sm)] border border-border opacity-25">
                  <span className="eyebrow text-[8px]">{WEEKDAYS[i]}</span>
                  <span className="font-serif text-base font-black tabular-nums">{Number(date.slice(8))}</span>
                </span>
              ) : (
                <Link
                  key={date}
                  to="/arhiv"
                  search={{ d: date }}
                  className="t5-archive-day flex min-h-14 flex-col items-center justify-center rounded-[var(--r-sm)] border border-border hover:border-foreground"
                  aria-label={`Odpri izdajo ${shortDate(date)}`}
                >
                  <span className="eyebrow text-[8px] text-muted-foreground">{WEEKDAYS[i]}</span>
                  <span className="font-serif text-base font-black tabular-nums">{Number(date.slice(8))}</span>
                  <span className="h-2 text-[9px] leading-none">{state.full ? "✓" : state.partial ? "•" : ""}</span>
                </Link>
              );
            })}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => canForward && setAnchor(shift(anchor, 7))}
            disabled={!canForward}
            className="shrink-0 rounded-[var(--r-sm)] text-xl disabled:opacity-25"
            aria-label="Naslednji teden"
          >
            ›
          </Button>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted-foreground tabular tracking-wide">
          {shortDate(start)}–{shortDate(end)}
        </p>
      </section>

      {recent.length > 0 && (
        <section className="mt-8" aria-labelledby="continue-title">
          <div className="flex items-baseline justify-between border-b border-foreground pb-2">
            <h2 id="continue-title" className="eyebrow text-foreground">Nadaljuj igre</h2>
            <span className="text-[11px] text-muted-foreground">Napredek je shranjen</span>
          </div>
          <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 py-4 md:-mx-8 md:px-8">
            {recent.map((item) => (
              <ContinueCard key={`${item.date}:${item.gameKey}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </>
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