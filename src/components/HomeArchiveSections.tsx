import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  loadRecentArchiveGames,
  subscribeArchiveProgress,
  archiveDoneFor,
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

/** Enostaven seeded shuffle, da so predlogi stabilni čez dan, a se vsak dan zamenjajo. */
function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(1_664_525, h + 0x9e3779b9) | 0) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const DAILY_KEYS: GameKey[] = ["povezave", "casovnica", "vijuga", "odmev", "planinka"];
const BONUS_KEYS: string[] = ["flux"];
const CROSSWORD_KEYS: string[] = ["mini", "midi", "skandi"];

/** Sestavi predloge priljubljenih preteklih iger: dnevne igre imajo prednost,
 *  nato bonus, nato križanke. Izključi današnji dan in že rešene uganke. */
function buildSuggestions(today: string, limit = 5): RecentArchiveGame[] {
  const done = archiveDoneFor;
  const isDone = (date: string, key: string) => done(date).includes(key);
  const candidates: RecentArchiveGame[] = [];

  // Pogledamo zadnjih 30 dni (brez današnjega).
  for (let offset = -1; offset >= -30; offset--) {
    const date = shift(today, offset);
    for (const key of DAILY_KEYS) {
      if (!done(date).includes(key)) candidates.push({ date, gameKey: key, openedAt: 0 });
    }
    for (const key of BONUS_KEYS) {
      if (!done(date).includes(key)) candidates.push({ date, gameKey: key, openedAt: 0 });
    }
    for (const key of CROSSWORD_KEYS) {
      if (!done(date).includes(key)) candidates.push({ date, gameKey: key, openedAt: 0 });
    }
  }

  if (candidates.length === 0) return [];

  // Vsak dan drugačen shuffle; dnevne igre dobijo višjo utež, da pridejo pogosteje na vrh.
  const dailyFirst = candidates
    .filter((c) => DAILY_KEYS.includes(c.gameKey as GameKey))
    .sort(() => 0);
  const bonus = candidates.filter((c) => BONUS_KEYS.includes(c.gameKey));
  const crosswords = candidates.filter((c) => CROSSWORD_KEYS.includes(c.gameKey));

  const shuffledDaily = seededShuffle(dailyFirst, today + "-daily").slice(0, limit);
  const shuffledBonus = seededShuffle(bonus, today + "-bonus").slice(0, Math.max(0, limit - shuffledDaily.length));
  const shuffledCw = seededShuffle(crosswords, today + "-cw").slice(
    0,
    Math.max(0, limit - shuffledDaily.length - shuffledBonus.length),
  );

  return seededShuffle([...shuffledDaily, ...shuffledBonus, ...shuffledCw], today + "-mix");
}

export function HomeArchiveSections({ today }: { today: string; playerId?: string }) {
  const latestPast = shift(today, -1);
  const [recent, setRecent] = useState<RecentArchiveGame[]>([]);

  useEffect(() => {
    const refresh = () => setRecent(loadRecentArchiveGames().slice(0, 5));
    refresh();
    return subscribeArchiveProgress(refresh);
  }, []);

  const items = useMemo<RecentArchiveGame[]>(() => {
    if (recent.length > 0) return recent;
    return buildSuggestions(today);
  }, [recent, today]);

  if (items.length === 0) return null;

  return (
    <section className="mt-8 border-t border-foreground pt-5" aria-labelledby="previous-editions-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted-foreground">Kadarkoli za vajo</p>
          <h2 id="previous-editions-title" className="mt-1 font-serif text-2xl sm:text-3xl font-black leading-none">
            Poskusi tudi te
          </h2>
        </div>
        <Link to="/arhiv" search={{ d: latestPast }} className="eyebrow whitespace-nowrap border-b border-foreground">
          Vse izdaje ›
        </Link>
      </div>

      <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 py-4 md:-mx-8 md:px-8">
        {items.map((item) => (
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
          <p className="mt-1 text-xs text-muted-foreground">{shortDate(item.date)} · Igraj ›</p>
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
