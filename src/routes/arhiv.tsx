import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getArchiveRange, type ArchiveDay } from "@/lib/archive.functions";
import { getSiteSettings } from "@/lib/site-settings.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { archiveDoneFor, subscribeArchiveProgress } from "@/lib/archive-progress";
import { getPuzzleDate, formatDateGenitive } from "@/lib/time";
import { getGame, type GameKey } from "@/lib/game-config";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { GameIcon } from "@/components/icons/GameIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { EditorialFooter } from "@/components/EditorialFooter";
import { HomeNavigation } from "@/components/HomeNavigation";
import { Button } from "@/components/ui/button";
import { KraljiceIcon } from "@/components/icons/KraljiceIcon";
import { MozaikIcon } from "@/components/icons/MozaikIcon";
import { PusciceIcon } from "@/components/icons/PusciceIcon";
import { SudokuIcon } from "@/components/icons/SudokuIcon";
import { autoTitle, solvedLocally } from "@/lib/shelves";

const WEEKDAYS = ["P", "T", "S", "Č", "P", "S", "N"];
const MONTH_NAMES = [
  "Januar", "Februar", "Marec", "April", "Maj", "Junij",
  "Julij", "Avgust", "September", "Oktober", "November", "December",
];
const DAILY_KEYS = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
const GENERATED_KEYS = ["kraljice", "puscice", "sudoku", "mozaik"] as const;
const GENERATED_META: Record<(typeof GENERATED_KEYS)[number], { name: string; color: string; Icon: typeof SudokuIcon }> = {
  kraljice: { name: "Kraljice", color: "kraljice", Icon: KraljiceIcon },
  puscice: { name: "Puščice", color: "puscice", Icon: PusciceIcon },
  sudoku: { name: "Sudoku", color: "sudoku", Icon: SudokuIcon },
  mozaik: { name: "Mozaik", color: "mozaik", Icon: MozaikIcon },
};
const isGenerated = (k: string): k is (typeof GENERATED_KEYS)[number] => (GENERATED_KEYS as readonly string[]).includes(k);
const OTHER_KEYS = ["flux", ...GENERATED_KEYS, "mini", "midi", "skandi"] as const;
const FILTERS = ["all", ...DAILY_KEYS, ...OTHER_KEYS] as const;
type FilterKey = (typeof FILTERS)[number];

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function isValidDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function monthEnd(date: string): string {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function changeMonth(date: string, delta: number): string {
  const [year, month] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function monthGridStart(date: string): string {
  const first = monthStart(date);
  const weekday = new Date(`${first}T12:00:00Z`).getUTCDay();
  return shift(first, -((weekday + 6) % 7));
}

function gameLabel(key: FilterKey): string {
  if (key === "all") return "Vse";
  if (isCrosswordVariant(key)) return CROSSWORDS[key].name.replace(" križanka", "").replace("Vikend ", "");
  if (isGenerated(key)) return GENERATED_META[key].name;
  return getGame(key)?.name ?? key;
}

function gameColor(key: string): string {
  if (isCrosswordVariant(key)) return CROSSWORDS[key].color;
  if (isGenerated(key)) return GENERATED_META[key].color;
  return getGame(key)?.color ?? "foreground";
}

export const Route = createFileRoute("/arhiv")({
  validateSearch: (search: Record<string, unknown>): { d?: string } => ({
    d: isValidDate(search.d) ? search.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Arhiv izdaj · Top5ob5" },
      { name: "description", content: "V arhivu Top5ob5 izberi datum in reši objavljene uganke preteklih dni." },
      { property: "og:title", content: "Arhiv izdaj · Top5ob5" },
      { property: "og:description", content: "Prejšnje izdaje Top5ob5 — izberi dan in reši uganke, ki si jih zamudil." },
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
  const requested = search.d && search.d <= today ? search.d : today;
  const [selected, setSelected] = useState(requested);
  const [cursor, setCursor] = useState(monthStart(requested));
  const [filter, setFilter] = useState<FilterKey>("all");
  const [playerId, setPlayerId] = useState("");
  const [, setProgressVersion] = useState(0);

  useEffect(() => setPlayerId(getOrCreatePlayer().id), []);
  useEffect(() => subscribeArchiveProgress(() => setProgressVersion((value) => value + 1)), []);
  useEffect(() => {
    setSelected(requested);
    setCursor(monthStart(requested));
  }, [requested]);

  const from = monthStart(cursor);
  const to = monthEnd(cursor);
  const archive = useQuery({
    queryKey: ["archive-month", from, to, playerId],
    queryFn: () => getArchiveRange({ data: { playerId: playerId || undefined, from, to } }),
    staleTime: 60 * 1000,
  });
  const settings = useQuery({
    queryKey: ["site-settings"],
    queryFn: () => getSiteSettings(),
    staleTime: 5 * 60 * 1000,
  });

  const archiveClosed = archive.data?.disabled === true || (!settings.isLoading && settings.data?.archiveEnabled !== true);
  // Samodejno generirane igre (Kraljice, Puščice, Sudoku, Mozaik) obstajajo za vsak objavljen dan.
  const days = useMemo(
    () =>
      (archive.data?.days ?? []).map((day) =>
        day.games.length === 0
          ? day
          : {
              ...day,
              games: [
                ...day.games,
                ...GENERATED_KEYS.filter((k) => !day.games.some((g) => g.key === k)).map((k) => ({ key: k, kind: "bonus" as ArchiveDay["games"][number]["kind"], title: autoTitle(k, day.date) ?? undefined })),
              ],
              solved: [...day.solved, ...GENERATED_KEYS.filter((k) => typeof window !== "undefined" && solvedLocally({ game: k, date: day.date }))],
            },
      ),
    [archive.data],
  );
  const dayByDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
  const selectedDay = dayByDate.get(selected) ?? null;
  const gridStart = monthGridStart(cursor);
  const calendarDates = Array.from({ length: 42 }, (_, index) => shift(gridStart, index));
  const monthNumber = Number(cursor.slice(5, 7));
  const monthYear = Number(cursor.slice(0, 4));
  const canGoNext = changeMonth(cursor, 1) <= monthStart(today);

  const solvedFor = (day: ArchiveDay) => new Set([...day.solved, ...archiveDoneFor(day.date)]);
  const visibleGames = selectedDay?.games.filter((game) => filter === "all" || game.key === filter) ?? [];
  const dailyGames = visibleGames.filter((game) => game.kind === "daily");
  const otherGames = visibleGames.filter((game) => game.kind !== "daily");

  function chooseDate(date: string) {
    if (date > today) return;
    setSelected(date);
    navigate({ to: "/arhiv", search: { d: date }, replace: true });
  }

  function moveMonth(delta: number) {
    const next = changeMonth(cursor, delta);
    if (delta > 0 && next > monthStart(today)) return;
    setCursor(next);
    const nextSelected = delta > 0 && monthStart(today) === next ? today : monthEnd(next);
    chooseDate(nextSelected);
  }

  if (archiveClosed) {
    return (
      <main className="min-h-screen bg-background pb-24">
        <HomeNavigation active="archive" />
        <div className="mx-auto max-w-[760px] px-6 pt-10 text-center md:px-10 xl:pt-16">
          <h1 className="font-serif text-[32px] font-black">Arhiv je zaprt</h1>
          <p className="mt-3 text-sm text-muted-foreground">Pretekle izdaje trenutno niso na voljo.</p>
          <Link to="/" className="mt-8 inline-block border-b border-foreground text-sm font-bold">Na današnje uganke</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background pb-24 xl:pb-0">
      <HomeNavigation active="archive" />
      <div className="mx-auto w-full max-w-[720px] px-6 pt-8 md:px-10 md:pt-10 xl:pt-14">
        <h1 className="text-center font-serif text-[32px] font-black leading-none">Arhiv</h1>

        <div className="-mx-6 mt-7 overflow-x-auto px-6 pb-1 md:-mx-10 md:px-10" aria-label="Filter iger">
          <div className="flex w-max gap-1.5">
            {FILTERS.map((key) => (
              <Button
                key={key}
                type="button"
                variant={filter === key ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className="h-9 rounded-[var(--r-btn)] border-[1.5px] border-foreground px-3 text-[13px] font-bold shadow-none"
              >
                {gameLabel(key)}
              </Button>
            ))}
          </div>
        </div>

        <section className="mt-5" aria-label={`${MONTH_NAMES[monthNumber - 1]} ${monthYear}`}>
          <div className="grid grid-cols-[32px_1fr_32px] items-center">
            <Button type="button" variant="outline" size="icon" onClick={() => moveMonth(-1)} aria-label="Prejšnji mesec" className="size-8 rounded-full border-border bg-background p-0 shadow-none">
              <ChevronLeft className="size-4" />
            </Button>
            <h2 className="text-center font-serif text-xl font-bold">{MONTH_NAMES[monthNumber - 1]} {monthYear}</h2>
            <Button type="button" variant="outline" size="icon" onClick={() => moveMonth(1)} disabled={!canGoNext} aria-label="Naslednji mesec" className="size-8 rounded-full border-border bg-background p-0 shadow-none">
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="mt-5 grid grid-cols-7 text-center eyebrow text-muted-foreground">
            {WEEKDAYS.map((weekday, index) => <span key={`${weekday}-${index}`}>{weekday}</span>)}
          </div>
          <div className="mt-3 grid grid-cols-7 gap-y-2 md:gap-y-3">
            {calendarDates.map((date) => {
              const inMonth = date.slice(0, 7) === cursor.slice(0, 7);
              const day = dayByDate.get(date);
              const future = date > today;
              const isSelected = date === selected;
              const games = day?.games ?? [];
              const solved = day ? solvedFor(day) : new Set<string>();
              const allSolved = games.length > 0 && games.every((game) => solved.has(game.key));
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => inMonth && !future && chooseDate(date)}
                  disabled={!inMonth || future}
                  aria-label={`${date}, ${games.length} iger`}
                  aria-current={isSelected ? "date" : undefined}
                  className={`flex min-h-[65px] flex-col items-center gap-2 rounded-[var(--r-sm)] py-0.5 ${!inMonth ? "invisible" : ""} ${future ? "opacity-30" : ""}`}
                >
                  <span className={`grid size-[34px] place-items-center rounded-full text-[15px] font-bold tabular ${isSelected ? "bg-foreground text-background" : allSolved ? "bg-muted" : ""}`}>
                    {Number(date.slice(8))}
                  </span>
                  <span className="flex max-w-[33px] flex-wrap justify-center gap-0.5" aria-hidden>
                    {games.map((game) => {
                      const matches = filter === "all" || game.key === filter;
                      const complete = solved.has(game.key);
                      return <span key={game.key} className="size-[5px] rounded-full border" style={{ borderColor: `var(--${gameColor(game.key)})`, backgroundColor: complete ? `var(--${gameColor(game.key)})` : "transparent", opacity: matches ? 1 : 0.15 }} />;
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-5 border-t border-border pt-5">
          <h2 className="font-serif text-xl font-bold capitalize">{formatDateGenitive(selected)}</h2>
          {archive.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nalagam izdajo…</p>
          ) : visibleGames.length === 0 ? (
            <p className="py-8 text-[15px] text-muted-foreground">{filter === "all" ? "Ta dan ni izšla nobena uganka." : "Ta dan ta igra ni izšla."}</p>
          ) : (
            <div className="mt-5 space-y-6">
              <ArchiveGroup title="Dnevnih pet" games={dailyGames} day={selectedDay} date={selected} />
              <ArchiveGroup title="Druge igre" games={otherGames} day={selectedDay} date={selected} />
            </div>
          )}
        </section>
      </div>
      <EditorialFooter />
    </main>
  );
}

function ArchiveGroup({ title, games, day, date }: { title: string; games: ArchiveDay["games"]; day: ArchiveDay | null; date: string }) {
  if (games.length === 0 || !day) return null;
  const solved = new Set([...day.solved, ...archiveDoneFor(date)]);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between eyebrow text-muted-foreground">
        <h3>{title}</h3><span>{games.length}</span>
      </div>
      <div className="space-y-2">
        {games.map((game) => <ArchiveRow key={game.key} gameKey={game.key} date={date} done={solved.has(game.key)} revealed={day.revealed.includes(game.key)} title={game.title} />)}
      </div>
    </div>
  );
}

function ArchiveRow({ gameKey, date, done, revealed, title }: { gameKey: string; date: string; done: boolean; revealed: boolean; title?: string }) {
  if (isGenerated(gameKey)) {
    const g = GENERATED_META[gameKey];
    return (
      <Link to={`/igra/${gameKey}` as "/igra/sudoku"} search={{ d: date } as never} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-[var(--r-card)] border border-border bg-card py-2 pl-2 pr-2.5 transition-colors hover:border-foreground">
        <span className="grid size-11 place-items-center rounded-[var(--r-cell)]" style={{ backgroundColor: `var(--${g.color}-soft)` }}><g.Icon size={30} /></span>
        <span className="min-w-0">
          <strong className="block truncate text-[15px] leading-tight">{g.name}</strong>
          <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{title}</span>
        </span>
        <span className={`rounded-[var(--r-btn)] border-[1.5px] border-foreground px-3 py-2 text-[13px] font-bold ${done ? "bg-background text-foreground" : "bg-foreground text-background"}`}>{done ? "✓ Rešeno" : "Igraj"}</span>
      </Link>
    );
  }
  const crossword = isCrosswordVariant(gameKey);
  const game = crossword ? null : getGame(gameKey);
  const meta = crossword ? CROSSWORDS[gameKey] : null;
  if (!crossword && !game) return null;
  const name = crossword ? meta?.name : game?.name;
  const color = crossword ? meta?.color : game?.color;
  const heading = title?.trim() || (crossword ? meta?.shortHow : game?.shortHow) || "";
  const content = (
    <>
      <span className="grid size-11 place-items-center rounded-[var(--r-cell)]" style={{ backgroundColor: `var(--${color}-soft)` }}>
        {crossword ? <CrosswordIcon variant={gameKey} size={30} className="text-foreground" /> : <GameIcon game={gameKey as GameKey} size={30} framed={false} className="text-foreground" />}
      </span>
      <span className="min-w-0">
        <strong className="block truncate text-[15px] leading-tight">{name}</strong>
        <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{heading}</span>
      </span>
      <span className={`rounded-[var(--r-btn)] border-[1.5px] border-foreground px-3 py-2 text-[13px] font-bold ${done || revealed ? "bg-background text-foreground" : "bg-foreground text-background"}`}>
        {done ? "✓ Rešeno" : revealed ? "Razkrito" : "Igraj"}
      </span>
    </>
  );
  const className = "grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-[var(--r-card)] border border-border bg-card py-2 pl-2 pr-2.5 transition-colors hover:border-foreground";
  return crossword ? (
    <Link to="/igra/krizanka/$variant" params={{ variant: gameKey }} search={{ d: date }} className={className}>{content}</Link>
  ) : (
    <Link to="/igra/$game" params={{ game: gameKey }} search={{ d: date }} className={className}>{content}</Link>
  );
}
