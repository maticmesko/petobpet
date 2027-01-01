import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { getArchiveRange, type ArchiveDay } from "@/lib/archive.functions";
import { archiveDoneFor, subscribeArchiveProgress } from "@/lib/archive-progress";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { EXTRA_GAMES, isExtraKey } from "@/lib/extra/games";
import { getShelvesConfig } from "@/lib/shelves.functions";
import { useAccess } from "@/lib/billing/use-access";
import {
  GENERATED_GAMES,
  SHELF_GAME_NAMES,
  solvedLocally,
  puzzleTitle,
  type ShelfItem,
} from "@/lib/shelves";
import { GameIcon, GAME_ART } from "@/components/icons/GameIcon";
import { SectionHeader } from "@/components/SectionHeader";
import { TILE_CLASS, TILE_ROW_CLASS, TileBody, tileDate } from "@/components/ArchiveTile";
import type { GameKey } from "@/lib/game-config";
const NAMES: Record<string, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  odmev: "Odmev",
  planinka: "Planinka",
  flux: "Preklop",
  mini: "Mini",
  midi: "Midi",
  skandi: "Skandinavka",
};
const GEN = {
  povezave: "Povezav",
  casovnica: "Časovnice",
  vijuga: "Vijuge",
  planinka: "Planinke",
  odmev: "Odmeva",
} as Record<string, string>;

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86_400_000).toISOString().slice(0, 10);
}
const sd = tileDate;
const range = (a: string, b: string) => `${sd(a)} – ${sd(b)}`;
const ugank = (n: number) =>
  n === 1 ? "uganka" : n === 2 ? "uganki" : n <= 4 ? "uganke" : "ugank";

/** Arhiv vrne največ 92 dni naenkrat, zato daljše obdobje razdelimo. */
function archiveWindows(dates: string[]): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (const d of [...dates].sort()) {
    const last = out.at(-1);
    if (last && d <= shift(last.from, 91)) last.to = d;
    else out.push({ from: d, to: d });
  }
  return out;
}
/** Te igre obstajajo za vsak datum, ostale samo, če je uganka res v arhivu. */
const ALWAYS_PLAYABLE: string[] = [...GENERATED_GAMES, "flux", "planinka"];

type Card = {
  key: string;
  label?: string;
  kicker: string;
  title: string;
  total: number;
  done: number;
  next: string;
  nextGame?: string;
  single?: boolean;
};
type Shelf = { title: string; filter: string; cards: Card[] };

function pack(
  days: ArchiveDay[],
  key: string,
  from: string,
  to: string,
  kicker: string,
  title: string,
  solved: (d: ArchiveDay, k: string) => boolean,
): Card | null {
  const items = days.filter(
    (d) => d.date >= from && d.date <= to && d.games.some((g) => g.key === key),
  );
  if (items.length < 2) return null;
  const done = items.filter((d) => solved(d, key)).length;
  const open = [...items].reverse().find((d) => !solved(d, key)) ?? items[items.length - 1];
  return { key, kicker, title, total: items.length, done, next: open.date };
}

export function HomeShelves({ today, playerId }: { today: string; playerId?: string }) {
  const access = useAccess();
  const to = shift(today, -1);
  const from = shift(today, -28);
  const [, setV] = useState(0);
  useEffect(() => subscribeArchiveProgress(() => setV((v) => v + 1)), []);
  const q = useQuery({
    queryKey: ["home-shelves", from, to, playerId ?? ""],
    queryFn: () => getArchiveRange({ data: { from, to, ...(playerId ? { playerId } : {}) } }),
    staleTime: 10 * 60 * 1000,
  });

  const cfgQ = useQuery({
    queryKey: ["shelves-config"],
    queryFn: () => getShelvesConfig(),
    staleTime: 5 * 60 * 1000,
  });

  // Zbirke kažejo tudi na starejše dni, zato zanje preberemo točno njihova obdobja.
  const windows = useMemo(
    () =>
      archiveWindows(
        (cfgQ.data?.collections ?? [])
          .filter((c) => c.enabled)
          .flatMap((c) => c.items)
          .map((i) => i.date)
          .filter((d) => d < today),
      ),
    [cfgQ.data, today],
  );
  const collectionDays = useQueries({
    queries: windows.map((w) => ({
      queryKey: ["home-shelves", w.from, w.to, playerId ?? ""],
      queryFn: () => getArchiveRange({ data: { ...w, ...(playerId ? { playerId } : {}) } }),
      staleTime: 10 * 60 * 1000,
    })),
    combine: (results) => ({
      ready: results.every((r) => r.isSuccess),
      days: results.flatMap((r) => r.data?.days ?? []),
    }),
  });

  const shelves = useMemo<Shelf[]>(() => {
    const cols = (cfgQ.data?.collections ?? []).filter(
      (c) => c.enabled && c.items.some((i) => i.date < today),
    );
    if (cols.length) {
      if (!collectionDays.ready) return [];
      const byDate = new Map(collectionDays.days.map((d) => [d.date, d]));
      const entry = (i: ShelfItem) => byDate.get(i.date)?.games.find((g) => g.key === i.game);
      const isDone = (i: ShelfItem) =>
        archiveDoneFor(i.date).includes(i.game) ||
        !!byDate.get(i.date)?.solved?.includes(i.game) ||
        solvedLocally(i);
      const archTitle = (i: ShelfItem) => entry(i)?.title;
      return cols
        .map((c) => ({
          title: c.title || c.shelf || "Zbirka",
          filter: "all",
          cards: c.items
            .filter((i) => i.date < today && (ALWAYS_PLAYABLE.includes(i.game) || !!entry(i)))
            .map((i) => ({
              key: i.game,
              kicker: sd(i.date),
              title: puzzleTitle(cfgQ.data, i.game, i.date, archTitle(i) ?? undefined),
              total: 1,
              done: isDone(i) ? 1 : 0,
              next: i.date,
              nextGame: i.game,
              single: true,
            })),
        }))
        .filter((s) => s.cards.length > 0);
    }
    const days = (q.data?.days ?? []).filter((d) => d.date < today);
    if (!days.length) return [];
    const solved = (d: ArchiveDay, k: string) =>
      d.solved?.includes(k) || archiveDoneFor(d.date).includes(k);
    const weeks = [0, 1, 2, 3].map((i) => ({ a: shift(to, -7 * i - 6), b: shift(to, -7 * i) }));
    const out: Shelf[] = [];

    const recent = ["povezave", "casovnica", "vijuga", "odmev", "planinka", "flux"]
      .map((k) =>
        pack(
          days,
          k,
          weeks[0].a,
          weeks[0].b,
          "Zadnjih 7 dni",
          range(weeks[0].a, weeks[0].b),
          solved,
        ),
      )
      .filter(Boolean) as Card[];
    if (recent.length) out.push({ title: "Zamujeno ta teden", filter: "all", cards: recent });

    for (const k of ["povezave", "casovnica", "planinka", "vijuga"]) {
      const cards = weeks
        .map((w, i) =>
          pack(
            days,
            k,
            w.a,
            w.b,
            i === 0 ? "Ta teden" : `Pred ${i} ${i === 1 ? "tednom" : "tedni"}`,
            range(w.a, w.b),
            solved,
          ),
        )
        .filter(Boolean) as Card[];
      if (cards.length >= 2) out.push({ title: `Zbirke ${GEN[k]}`, filter: k, cards });
    }

    const cw = ["mini", "midi", "skandi"]
      .flatMap((k) =>
        [0, 1].map((h) => {
          const b = shift(to, -14 * h);
          const a = shift(b, -13);
          return pack(
            days,
            k,
            a,
            b,
            (
              { mini: "Mini · 5 × 5", midi: "Midi · 7 × 7", skandi: "Vikend · 13 × 13" } as Record<
                string,
                string
              >
            )[k],
            range(a, b),
            solved,
          );
        }),
      )
      .filter(Boolean) as Card[];
    if (cw.length) out.push({ title: "Križanke", filter: "mini", cards: cw });
    return out;
  }, [q.data, cfgQ.data, collectionDays, today, to]);

  if (!shelves.length) return null;
  return (
    <div>
      {shelves.map((s) => (
        <section key={s.title} className="mt-[52px]" aria-label={s.title}>
          <SectionHeader
            title={s.title}
            aside={
              <Link
                to="/arhiv"
                search={{ d: to }}
                className="eyebrow whitespace-nowrap text-foreground"
              >
                Vse ›
              </Link>
            }
          />
          <div className={TILE_ROW_CLASS}>
            {s.cards.map((c) => (
              <ShelfCard
                key={c.key + c.next + c.title}
                c={c}
                locked={access.locked({ kind: "game", key: c.nextGame ?? c.key, date: c.next })}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ShelfCard({ c, locked }: { c: Card; locked: boolean }) {
  const cw = isCrosswordVariant(c.key) ? c.key : null;
  const color = cw ? CROSSWORDS[cw].color : c.key;
  const complete = c.done >= c.total;
  const art = cw ? (
    <CrosswordIcon variant={cw} size={56} />
  ) : isExtraKey(c.key) ? (
    <ExtraIcon game={c.key} size={56} />
  ) : c.key in GAME_ART ? (
    <GameIcon game={c.key as GameKey} size={56} />
  ) : null;
  const body = (
    <TileBody
      color={color}
      label={c.label ?? NAMES[c.key] ?? SHELF_GAME_NAMES[c.key as keyof typeof SHELF_GAME_NAMES]}
      icon={art}
      kicker={c.kicker}
      title={c.title}
      locked={locked && !complete}
      complete={complete}
      note={
        c.single
          ? undefined
          : c.done > 0
            ? `${c.done}/${c.total}${complete ? " · rešeno" : ""}`
            : `${c.total} ${ugank(c.total)}`
      }
    />
  );
  const cls = TILE_CLASS;
  const style = { background: `var(--${color}-soft)` };
  const g = c.nextGame ?? c.key;
  if (isCrosswordVariant(g))
    return (
      <Link
        to="/igra/krizanka/$variant"
        params={{ variant: g }}
        search={{ d: c.next }}
        className={cls}
        style={style}
      >
        {body}
      </Link>
    );
  if (isExtraKey(g))
    return (
      <Link
        to={EXTRA_GAMES[g].route as "/igra/sudoku"}
        search={{ d: c.next }}
        className={cls}
        style={style}
      >
        {body}
      </Link>
    );
  return (
    <Link
      to="/igra/$game"
      params={{ game: g }}
      search={{ d: c.next }}
      className={cls}
      style={style}
    >
      {body}
    </Link>
  );
}
