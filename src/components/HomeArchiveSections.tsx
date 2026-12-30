import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getArchiveRange } from "@/lib/archive.functions";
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
import { SectionHeader } from "@/components/SectionHeader";
import { useAccess } from "@/lib/billing/use-access";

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

/** Iz resničnega arhiva sestavi predloge; dnevne igre imajo prednost, nato bonus in križanke. */
function buildSuggestions(
  today: string,
  days: Array<{ date: string; games: Array<{ key: string }> }>,
  limit = 15,
): RecentArchiveGame[] {
  const isDone = (date: string, key: string) => archiveDoneFor(date).includes(key);
  const candidates: RecentArchiveGame[] = [];
  for (const day of days) {
    if (day.date >= today) continue;
    for (const g of day.games) {
      if (!isDone(day.date, g.key))
        candidates.push({ date: day.date, gameKey: g.key, openedAt: 0 });
    }
  }
  if (candidates.length === 0) return [];

  const daily = candidates.filter((c) => DAILY_KEYS.includes(c.gameKey as GameKey));
  const bonus = candidates.filter((c) => BONUS_KEYS.includes(c.gameKey));
  const crosswords = candidates.filter((c) => CROSSWORD_KEYS.includes(c.gameKey));

  const shuffledDaily = seededShuffle(daily, today + "-daily");
  const shuffledBonus = seededShuffle(bonus, today + "-bonus");
  const shuffledCw = seededShuffle(crosswords, today + "-cw");

  const picked: RecentArchiveGame[] = [];
  const pushFrom = (list: RecentArchiveGame[], max: number) => {
    for (const item of list) {
      if (picked.length >= limit || max <= 0) break;
      picked.push(item);
      max -= 1;
    }
  };
  pushFrom(shuffledDaily, Math.ceil(limit * 0.7));
  pushFrom(shuffledCw, 3);
  pushFrom(shuffledBonus, 2);
  // Zapolni preostanek s čimerkoli, kar je še na voljo.
  pushFrom(
    [...shuffledDaily, ...shuffledCw, ...shuffledBonus].filter((c) => !picked.includes(c)),
    limit,
  );

  return seededShuffle(picked, today + "-mix").slice(0, limit);
}

interface CardItem extends RecentArchiveGame {
  started: boolean;
  title?: string;
}

export function HomeArchiveSections({ today, playerId }: { today: string; playerId?: string }) {
  const access = useAccess();
  const latestPast = shift(today, -1);
  const [recent, setRecent] = useState<RecentArchiveGame[]>([]);

  useEffect(() => {
    const refresh = () => setRecent(loadRecentArchiveGames().slice(0, 15));
    refresh();
    return subscribeArchiveProgress(refresh);
  }, []);

  const from = shift(today, -90);
  const archive = useQuery({
    queryKey: ["archive-suggestions", from, latestPast, playerId ?? ""],
    queryFn: () =>
      getArchiveRange({ data: { from, to: latestPast, ...(playerId ? { playerId } : {}) } }),
    staleTime: 10 * 60 * 1000,
  });

  const items = useMemo<CardItem[]>(() => {
    const days = archive.data?.days ?? [];
    if (days.length === 0) return [];

    // Kaj je resnično na voljo (in še ni rešeno na strežniku).
    const available = new Map<string, Map<string, string | undefined>>();
    for (const day of days) {
      const solved = new Set([...(day.solved ?? []), ...archiveDoneFor(day.date)]);
      // Prikažemo samo uganke, ki imajo svoje ime.
      const entries = day.games.filter((g) => !solved.has(g.key) && !!g.title?.trim());
      if (entries.length > 0) {
        available.set(day.date, new Map(entries.map((g) => [g.key, g.title])));
      }
    }
    const titleFor = (date: string, key: string) => available.get(date)?.get(key);

    const started: CardItem[] = recent
      .filter((r) => available.get(r.date)?.has(r.gameKey))
      .map((r) => ({ ...r, started: true, title: titleFor(r.date, r.gameKey) }));

    const suggestions = buildSuggestions(
      today,
      days.map((d) => ({
        date: d.date,
        games: [...(available.get(d.date)?.keys() ?? [])].map((key) => ({ key })),
      })),
    )
      .filter((s) => !started.some((r) => r.date === s.date && r.gameKey === s.gameKey))
      .map((s) => ({ ...s, started: false, title: titleFor(s.date, s.gameKey) }));

    return [...started, ...suggestions].slice(0, 15);
  }, [recent, today, archive.data]);

  if (items.length === 0) return null;

  return (
    <section className="mt-[52px]" aria-label="Pretekle uganke">
      <SectionHeader
        title={items.some((item) => item.started) ? "Dokončaj, kar si začel" : "Pretekle uganke"}
        aside={
          <Link
            to="/arhiv"
            search={{ d: latestPast }}
            className="eyebrow whitespace-nowrap text-foreground"
          >
            Vse ›
          </Link>
        }
      />

      <div className="-mx-6 flex snap-x gap-3 overflow-x-auto px-6 pt-4 pb-1 md:-mx-10 md:px-10 xl:mx-0 xl:px-0">
        {items.map((item, i) => (
          <ContinueCard
            key={`${item.date}:${item.gameKey}`}
            item={item}
            index={i}
            locked={access.locked({ kind: "game", key: item.gameKey, date: item.date })}
          />
        ))}
      </div>
    </section>
  );
}

function ContinueCard({ item, index, locked }: { item: CardItem; index: number; locked: boolean }) {
  const crosswordVariant = isCrosswordVariant(item.gameKey) ? item.gameKey : null;
  const game = crosswordVariant ? null : getGame(item.gameKey);
  if (!crosswordVariant && !game) return null;
  const name = crosswordVariant ? CROSSWORDS[crosswordVariant].name : game?.name;
  const heading = item.title?.trim() || name;
  const color = crosswordVariant ? CROSSWORDS[crosswordVariant].color : game?.color;

  const content = (
    <>
      <div
        className="grid h-16 shrink-0 place-items-center"
        style={{ background: `var(--${color}-soft)` }}
      >
        {crosswordVariant ? (
          <CrosswordIcon variant={crosswordVariant} size={36} className="text-foreground" />
        ) : (
          <GameIcon game={item.gameKey as GameKey} size={36} className="text-foreground" />
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 py-2.5">
        <p className="text-[10px] text-muted-foreground">{shortDate(item.date)}</p>
        <h3 className="mt-1 line-clamp-2 font-serif text-[14px] font-black leading-tight">
          {heading}
        </h3>
        <p className="mt-auto pt-2 text-[10px] text-muted-foreground">
          {locked ? "🔒 Za naročnike ›" : item.started ? "Nadaljuj ›" : "Igraj ›"}
        </p>
      </div>
    </>
  );

  const className =
    "t5-continue-card flex min-h-[140px] w-[150px] shrink-0 snap-start flex-col overflow-hidden rounded-[var(--r-card)] border border-border bg-card";
  const style = { animationDelay: `${Math.min(index, 10) * 45}ms` } as const;

  return crosswordVariant ? (
    <Link
      to="/igra/krizanka/$variant"
      params={{ variant: crosswordVariant }}
      search={{ d: item.date }}
      className={className}
      style={style}
    >
      {content}
    </Link>
  ) : (
    <Link
      to="/igra/$game"
      params={{ game: item.gameKey }}
      search={{ d: item.date }}
      className={className}
      style={style}
    >
      {content}
    </Link>
  );
}
