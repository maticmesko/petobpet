import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { getArchiveRange, type ArchiveDay } from "@/lib/archive.functions";
import { getSiteSettings } from "@/lib/site-settings.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { archiveDoneFor } from "@/lib/archive-progress";
import { getPuzzleDate, puzzleNumber, formatDateGenitive } from "@/lib/time";
import { getGame } from "@/lib/game-config";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { GameIcon } from "@/components/icons/GameIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { EditorialFooter } from "@/components/EditorialFooter";
import type { GameKey } from "@/lib/game-config";

const WEEKDAYS = ["P", "T", "S", "Č", "P", "S", "N"];

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 24 * 3600 * 1000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate(),
  ).padStart(2, "0")}`;
}

/** Ponedeljek tedna, v katerem je dani datum. */
function weekStart(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = nedelja
  return shift(date, -((wd + 6) % 7));
}

function isValidDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export const Route = createFileRoute("/arhiv")({
  validateSearch: (search: Record<string, unknown>): { d?: string } => ({
    d: isValidDate(search.d) ? search.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Arhiv izdaj · Top5ob5" },
      {
        name: "description",
        content:
          "Zamudil si kakšen dan? V arhivu Top5ob5 poišči prejšnje izdaje in reši uganke preteklih dni.",
      },
      { property: "og:title", content: "Arhiv izdaj · Top5ob5" },
      {
        property: "og:description",
        content: "Prejšnje izdaje Top5ob5 — izberi dan in reši uganke, ki si jih zamudil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://5ob5.si/arhiv" }],
  }),
  component: ArchivePage,
});

function ArchivePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = getPuzzleDate();
  const selected = search.d && search.d <= today ? search.d : today;
  const [playerId, setPlayerId] = useState<string>("");
  const [localDone, setLocalDone] = useState<string[]>([]);

  useEffect(() => {
    setPlayerId(getOrCreatePlayer().id);
  }, []);
  useEffect(() => {
    setLocalDone(archiveDoneFor(selected));
  }, [selected]);

  const start = weekStart(selected);
  const end = shift(start, 6);

  const week = useQuery({
    queryKey: ["archive-week", start, playerId],
    queryFn: () => getArchiveRange({ data: { playerId: playerId || undefined, from: start, to: end } }),
    staleTime: 60 * 1000,
  });

  const settings = useQuery({
    queryKey: ["site-settings"],
    queryFn: () => getSiteSettings(),
    staleTime: 5 * 60 * 1000,
  });
  const archiveClosed =
    week.data?.disabled === true || (!settings.isLoading && settings.data?.archiveEnabled !== true);

  const days = week.data?.days ?? [];
  const firstDate = week.data?.firstDate ?? null;
  const dayByDate = useMemo(() => {
    const map = new Map<string, ArchiveDay>();
    for (const d of days) map.set(d.date, d);
    return map;
  }, [days]);
  const current = dayByDate.get(selected) ?? null;

  const canGoBack = !firstDate || shift(start, -1) >= firstDate;
  const canGoForward = end < today;

  function select(date: string) {
    navigate({ to: "/arhiv", search: { d: date } });
  }

  const doneSet = useMemo(() => {
    const s = new Set<string>(current?.solved ?? []);
    for (const k of localDone) s.add(k);
    return s;
  }, [current, localDone]);

  if (archiveClosed) {
    return (
      <main className="min-h-screen bg-background pb-24">
        <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl px-5 md:px-8 pt-4 md:pt-6">
          <div className="eyebrow">
            <Link to="/" className="text-muted-foreground hover:text-foreground">
              ← Današnje uganke
            </Link>
          </div>
          <header className="mt-3 border-t-2 border-b border-foreground pt-6 pb-5 text-center">
            <h1 className="font-serif text-[2.2rem] leading-[0.95] md:text-5xl font-black tracking-[-0.02em]">
              Arhiv je zaprt
            </h1>
            <p className="mt-3 text-[13px] md:text-sm text-muted-foreground">
              Pretekle izdaje trenutno niso na voljo. Vsak dan ob 5.00 izide nov komplet ugank.
            </p>
          </header>
          <div className="mt-8 text-center">
            <Link to="/" className="eyebrow border-b border-foreground">
              Na današnje uganke →
            </Link>
          </div>
        </div>
        <EditorialFooter />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl px-5 md:px-8 pt-4 md:pt-6">
        <div className="flex items-center justify-between gap-3 eyebrow">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            ← Današnje uganke
          </Link>
          <span className="text-muted-foreground">Arhiv</span>
        </div>

        <header className="mt-3 border-t-2 border-b border-foreground pt-6 pb-5 text-center">
          <h1 className="font-serif text-[2.2rem] leading-[0.95] md:text-5xl font-black tracking-[-0.02em]">
            Prejšnje izdaje
          </h1>
          <p className="mt-2 text-[13px] md:text-sm text-muted-foreground">
            Izberi dan in reši, kar si zamudil. Rezultati preteklih dni so za vajo — niz in
            lestvice ostanejo nespremenjeni.
          </p>
        </header>

        {/* ===== Tedenski izbirnik ===== */}
        <section className="mt-5">
          <div className="flex items-center justify-between gap-3 border-b border-foreground pb-2">
            <button
              onClick={() => canGoBack && select(shift(selected, -7))}
              disabled={!canGoBack}
              className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-30"
              aria-label="Prejšnji teden"
            >
              ‹ Teden
            </button>
            <span className="eyebrow text-foreground tabular">
              {Number(start.slice(8))}. – {Number(end.slice(8))}. {monthLabel(start, end)}
            </span>
            <button
              onClick={() => canGoForward && select(shift(selected, 7) > today ? today : shift(selected, 7))}
              disabled={!canGoForward}
              className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-30"
              aria-label="Naslednji teden"
            >
              Teden ›
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => shift(start, i)).map((date, i) => {
              const day = dayByDate.get(date);
              const isFuture = date > today;
              const isToday = date === today;
              const isSelected = date === selected;
              const before = !!firstDate && date < firstDate;
              const disabled = isFuture || before || (!!day && !day.hasEdition);
              const total = day?.games.filter((g) => g.kind === "daily").length ?? 0;
              const solvedDaily =
                day?.solved.filter((k) =>
                  day.games.some((g) => g.key === k && g.kind === "daily"),
                ).length ?? 0;
              const full = total > 0 && solvedDaily === total;
              const partial = solvedDaily > 0 && !full;

              return (
                <button
                  key={date}
                  onClick={() => !disabled && select(date)}
                  disabled={disabled}
                  aria-current={isSelected ? "date" : undefined}
                  className={`flex flex-col items-center gap-0.5 rounded-[var(--r-sm)] border py-2 transition-colors ${
                    isSelected
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-foreground hover:border-foreground"
                  } ${disabled ? "opacity-30" : ""}`}
                >
                  <span className="eyebrow text-[9px] opacity-70">{WEEKDAYS[i]}</span>
                  <span className="font-serif text-lg font-black leading-none tabular-nums">
                    {Number(date.slice(8))}
                  </span>
                  <span className="flex h-3 items-center text-[10px] leading-none">
                    {full ? (
                      <span aria-label="Rešeno">✓</span>
                    ) : partial ? (
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
                    ) : isToday ? (
                      <span className="eyebrow text-[8px] opacity-70">danes</span>
                    ) : (
                      <span aria-hidden>&nbsp;</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ===== Izbrani dan ===== */}
        <div className="mt-7 flex items-baseline justify-between gap-3 border-b border-foreground pb-2">
          <h2 className="eyebrow text-foreground truncate">{formatDateGenitive(selected)}</h2>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular tracking-wide">
            št. {puzzleNumber(selected)}
          </span>
        </div>

        {week.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nalagam izdajo…</p>
        ) : !current || !current.hasEdition || current.games.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Za ta dan ni shranjene izdaje.
          </p>
        ) : (
          <>
            <section className="divide-y divide-border">
              {current.games
                .filter((g) => g.kind !== "crossword")
                .map((g) => (
                  <ArchiveRow
                    key={g.key}
                    gameKey={g.key}
                    date={selected}
                    done={doneSet.has(g.key)}
                    revealed={current.revealed.includes(g.key)}
                    {...(g.title ? { title: g.title } : {})}
                  />
                ))}
            </section>

            {current.games.some((g) => g.kind === "crossword") && (
              <>
                <div className="mt-7 flex items-baseline justify-between border-b border-foreground pb-2">
                  <h2 className="eyebrow text-foreground">Križanke tega dne</h2>
                </div>
                <section className="divide-y divide-border">
                  {current.games
                    .filter((g) => g.kind === "crossword")
                    .map((g) => (
                      <ArchiveRow
                        key={g.key}
                        gameKey={g.key}
                        date={selected}
                        done={doneSet.has(g.key)}
                        revealed={false}
                        {...(g.title ? { title: g.title } : {})}
                      />
                    ))}
                </section>
              </>
            )}
          </>
        )}

        <div className="mt-8 border-t border-border pt-4 text-center">
          <Link to="/" className="eyebrow border-b border-foreground">
            Nazaj na današnje uganke →
          </Link>
        </div>
      </div>
      <EditorialFooter />
    </main>
  );
}

function monthLabel(start: string, end: string): string {
  const a = MONTH_NAMES[Number(start.slice(5, 7)) - 1];
  const b = MONTH_NAMES[Number(end.slice(5, 7)) - 1];
  return a === b ? a : `${a}/${b}`;
}

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "maj",
  "jun",
  "jul",
  "avg",
  "sep",
  "okt",
  "nov",
  "dec",
];

function ArchiveRow({
  gameKey,
  date,
  done,
  revealed,
  title,
}: {
  gameKey: string;
  date: string;
  done: boolean;
  revealed: boolean;
  title?: string;
}) {
  const crossword = isCrosswordVariant(gameKey);
  const game = crossword ? null : getGame(gameKey);
  const meta = crossword ? CROSSWORDS[gameKey] : null;
  const name = crossword ? meta!.name : (game?.name ?? gameKey);
  const color = crossword ? meta!.color : (game?.color ?? "border");
  const how = crossword ? meta!.shortHow : (game?.shortHow ?? "");
  const heading = title?.trim() || name;
  const status = done ? "✓ Rešeno" : revealed ? "Rešitev razkrita" : null;
  const subline = heading === name ? (status ?? how) : status ? `${name} · ${status}` : name;

  const inner = (
    <>
      <span
        aria-hidden
        className="self-center h-14 sm:h-16 rounded-sm"
        style={{ backgroundColor: `var(--${color})` }}
      />
      {crossword ? (
        <CrosswordIcon
          variant={gameKey}
          size={40}
          className="text-foreground shrink-0 !w-10 !h-10 sm:!w-[52px] sm:!h-[52px]"
        />
      ) : (
        <GameIcon
          game={gameKey as GameKey}
          size={40}
          className="text-foreground shrink-0 !w-10 !h-10 sm:!w-[52px] sm:!h-[52px]"
        />
      )}
      <div className="min-w-0">
        <h3 className="font-serif text-xl sm:text-2xl font-bold tracking-tight leading-tight truncate">
          {heading}
        </h3>
        <p className="mt-0.5 text-[13px] sm:text-[15px] text-muted-foreground leading-snug truncate">
          {subline}
        </p>
      </div>
      <span
        aria-hidden
        className="self-center text-2xl sm:text-3xl text-muted-foreground shrink-0 leading-none"
      >
        ›
      </span>
    </>
  );

  const className =
    "group grid grid-cols-[3px_auto_1fr_auto] items-center gap-4 sm:gap-5 py-[18px] sm:py-6 active:opacity-70 transition-opacity";

  if (crossword) {
    return (
      <Link
        to="/krizanka/$variant"
        params={{ variant: gameKey }}
        search={{ d: date }}
        className={className}
      >
        {inner}
      </Link>
    );
  }
  return (
    <Link to="/igra/$game" params={{ game: gameKey }} search={{ d: date }} className={className}>
      {inner}
    </Link>
  );
}
