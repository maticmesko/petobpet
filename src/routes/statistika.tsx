import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { getPlayerStats, STATS_GAMES, SCORE_BUCKETS, scoreBucket } from "@/lib/stats.functions";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { PlayerProfile } from "@/components/stats/PlayerProfile";
import { useAccess } from "@/lib/billing/use-access";
import { addDays, EXTRA_GAMES, EXTRA_KEYS, isEditorial } from "@/lib/extra/games";
import { getExtraDays } from "@/lib/extra/puzzles.functions";
import { getExtraPlays } from "@/lib/extra/results.functions";
import { syncLocalResults } from "@/lib/extra/send-results";
import { gameColor, gameName } from "@/lib/stats/games";
import type { Play } from "@/lib/stats/profile";
import { getOrCreatePlayer } from "@/lib/player";
import { formatDayMonthGenitive, formatDuration } from "@/lib/time";
import { HomeNavigation } from "@/components/HomeNavigation";
import { EditorialFooter } from "@/components/EditorialFooter";

export const Route = createFileRoute("/statistika")({
  head: () => ({
    meta: [
      { title: "Statistika — Top5ob5" },
      {
        name: "description",
        content:
          "Tvoj tip igralca, niz, povprečni čas, porazdelitev točk in osebni rekordi v vseh igrah Top5ob5.",
      },
      { property: "og:title", content: "Statistika — Top5ob5" },
      {
        property: "og:description",
        content: "Tvoj niz, povprečni čas in osebni rekordi v dnevnih ugankah Top5ob5.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://5ob5.si/statistika" }],
  }),
  component: StatsPage,
});

type Tab = string;
const ORDER: string[] = [...STATS_GAMES, "flux", ...EXTRA_KEYS, "mini", "midi", "skandi"];
const MONTHS_GEN = [
  "januarja",
  "februarja",
  "marca",
  "aprila",
  "maja",
  "junija",
  "julija",
  "avgusta",
  "septembra",
  "oktobra",
  "novembra",
  "decembra",
];
const SHORT = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];

function shortDate(d: string) {
  const [, m, day] = d.split("-").map(Number);
  return `${day}. ${SHORT[m - 1]}`;
}
function sinceLabel(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return `${day}. ${MONTHS_GEN[m - 1]} ${y}`;
}
function gamesWord(n: number) {
  const a = n % 100;
  if (a === 1) return "IGRA";
  if (a === 2) return "IGRI";
  if (a === 3 || a === 4) return "IGRE";
  return "IGER";
}
function shift(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86_400_000).toISOString().slice(0, 10);
}
const fmtInt = (n: number) => n.toLocaleString("sl-SI");
const colorOf = (t: Tab) => (t === "all" ? "var(--foreground)" : gameColor(t));

function longestRun(dates: string[]): { len: number; end: string | null } {
  const sorted = [...new Set(dates)].sort();
  let best = 0,
    end: string | null = null,
    run = 0,
    prev: string | null = null;
  for (const d of sorted) {
    run = prev && shift(prev, 1) === d ? run + 1 : 1;
    if (run > best) {
      best = run;
      end = d;
    }
    prev = d;
  }
  return { len: best, end };
}

function StatsPage() {
  const [playerId, setPlayerId] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  useEffect(() => setPlayerId(getOrCreatePlayer().id), []);
  const q = useQuery({
    queryKey: ["player-stats", playerId],
    queryFn: () => getPlayerStats({ data: { playerId } }),
    enabled: !!playerId,
  });
  // Najprej pošljemo rezultate, ki so ostali samo na napravi, nato preberemo vse.
  const extra = useQuery({
    queryKey: ["extra-plays", playerId],
    queryFn: async () => {
      await syncLocalResults();
      return getExtraPlays({ data: { playerId } });
    },
    enabled: !!playerId,
  });
  const s = q.data;
  const access = useAccess();
  const [offer, setOffer] = useState(false);
  const locked = access.locked({ kind: "stats" });
  const today = s?.today ?? "";
  const days = useQuery({
    queryKey: ["extra-days", today],
    queryFn: () => getExtraDays({ data: { from: today, to: today } }),
    enabled: !!today,
    staleTime: 5 * 60_000,
  });
  const plays = useMemo<Play[]>(
    () => [...(s?.plays ?? []), ...(extra.data ?? [])],
    [s, extra.data],
  );
  const loaded = !!s && !extra.isLoading;
  const firstDate = plays.reduce<string | null>((m, p) => (!m || p.date < m ? p.date : m), null);
  const suggestions = useMemo(() => {
    if (!today) return [];
    const recent = new Set(plays.filter((p) => p.date > addDays(today, -28)).map((p) => p.game));
    return EXTRA_KEYS.filter(
      (k) =>
        !recent.has(k) &&
        access.cfg.games[k] !== "hidden" &&
        (!isEditorial(k) || days.data?.some((d) => d.game === k)),
    )
      .slice(0, 2)
      .map((k) => ({ game: k, meta: EXTRA_GAMES[k].meta }));
  }, [plays, today, access.cfg, days.data]);

  return (
    <main className="min-h-screen bg-background pb-24 xl:pb-0">
      <HomeNavigation active="stats" />
      <div className="mx-auto w-full max-w-[720px] px-5 pt-8 md:px-10 md:pt-10 xl:pt-14">
        <header className="border-y border-foreground border-t-2 pb-3.5 pt-[18px] text-center">
          <h1 className="font-serif text-[32px] font-black leading-none tracking-[-0.02em]">
            Statistika
          </h1>
          <p className="eyebrow mt-2 text-muted-foreground">
            {firstDate
              ? `OD ${sinceLabel(firstDate).toUpperCase()} · ${plays.length} ${gamesWord(plays.length)}`
              : !loaded
                ? "\u00a0"
                : "ŠE BREZ ODIGRANIH UGANK"}
          </p>
        </header>

        <div className="grid grid-cols-2">
          <Big value={s ? String(s.currentStreak) : "—"} label="dni v nizu" />
          <Big value={s ? String(s.longestStreak) : "—"} label="najdaljši niz" left />
          <Big
            value={s?.avgSolvedMs != null ? formatDuration(s.avgSolvedMs) : "—"}
            label="povprečen čas"
          />
          <Big
            value={s?.fasterPct != null ? String(s.fasterPct) : "—"}
            suffix={s?.fasterPct != null ? "%" : undefined}
            label="hitrejši od igralcev"
            left
          />
        </div>

        {extra.isError && (
          <p role="alert" className="mt-4 text-[13px] text-muted-foreground">
            Rezultatov dodatnih iger ni bilo mogoče naložiti.{" "}
            <button
              type="button"
              className="font-bold underline"
              onClick={() => void extra.refetch()}
            >
              Poskusi znova
            </button>
          </p>
        )}
        {s && loaded && plays.length > 0 ? (
          <div className="relative">
            <div
              inert={locked || undefined}
              className={
                locked ? "pointer-events-none select-none opacity-50 blur-[6px]" : undefined
              }
            >
              <PlayerProfile plays={plays} today={s.today} suggestions={suggestions} />
              <Details plays={plays} today={s.today} tab={tab} setTab={setTab} />
            </div>
            {locked && (
              <div className="absolute inset-0 flex items-start justify-center pt-10">
                <div className="sticky top-10 flex w-full max-w-[320px] flex-col items-center gap-2.5 rounded-[14px] border border-foreground bg-background p-5 text-center shadow-lg">
                  <h2 className="text-balance font-serif text-[22px] font-black leading-[1.15]">
                    Podrobna statistika je za naročnike
                  </h2>
                  <p className="text-pretty text-[14px] leading-[1.45] text-muted-foreground">
                    Tip igralca, porazdelitev rezultatov, rekordi, koledar igranja in vsaka igra
                    posebej.
                  </p>
                  <button
                    type="button"
                    onClick={() => setOffer(true)}
                    className="mt-1 w-full rounded-[10px] bg-foreground p-[13px] text-[15px] font-bold text-background"
                  >
                    Poglej ponudbo
                  </button>
                </div>
              </div>
            )}
            {offer && (
              <OfferSheet
                access={access}
                context={{ ctx: "stats" }}
                onClose={() => setOffer(false)}
              />
            )}
          </div>
        ) : loaded ? (
          <div className="mt-10 text-center">
            <p className="text-[15px] text-muted-foreground">
              Ko rešiš prvo uganko, se tu pokažejo porazdelitev točk, rekordi in aktivnost.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex h-12 items-center rounded-[var(--r-btn)] bg-foreground px-6 text-[15px] font-bold text-background"
            >
              Začni prvo uganko
            </Link>
          </div>
        ) : null}
      </div>
      <EditorialFooter />
    </main>
  );
}

function Big({
  value,
  label,
  suffix,
  left,
}: {
  value: string;
  label: string;
  suffix?: string;
  left?: boolean;
}) {
  return (
    <div className={`border-b border-border py-5 ${left ? "border-l pl-4 md:pl-6" : "pr-4"}`}>
      <div className="font-serif text-[44px] font-black leading-[0.95] tabular">
        {value}
        {suffix && <span className="ml-1 text-[28px] font-normal">{suffix}</span>}
      </div>
      <div className="mt-2 text-[13px]">{label}</div>
    </div>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between border-b border-foreground pb-2">
        <h2 className="eyebrow">{title}</h2>
        {right && <span className="text-[13px] text-muted-foreground">{right}</span>}
      </div>
      {children}
    </section>
  );
}

function Details({
  plays,
  today,
  tab,
  setTab,
}: {
  plays: Play[];
  today: string;
  tab: Tab;
  setTab: (t: Tab) => void;
}) {
  const present = useMemo(
    () =>
      ORDER.filter(
        (g) => (STATS_GAMES as readonly string[]).includes(g) || plays.some((p) => p.game === g),
      ),
    [plays],
  );
  const filtered = useMemo(
    () => (tab === "all" ? plays : plays.filter((p) => p.game === tab)),
    [plays, tab],
  );
  const color = colorOf(tab);

  const buckets = useMemo(() => {
    const b = SCORE_BUCKETS.map(() => 0);
    for (const p of filtered) b[scoreBucket(p.score)]++;
    return b;
  }, [filtered]);
  const maxB = Math.max(...buckets);
  const topIdx = buckets.indexOf(maxB);
  const avgScore = filtered.length
    ? Math.round(filtered.reduce((a, p) => a + p.score, 0) / filtered.length)
    : 0;

  const records = useMemo(() => {
    const out: { key: string; color: string; title: string; sub: string; value: string }[] = [];
    const games = tab === "all" ? present : [tab];
    for (const g of games) {
      const name = gameName(g);
      const solved = plays.filter((p) => p.game === g && p.solved);
      if (!solved.length) continue;
      if (g === "cvetober") {
        // Pri Cvetoberu šteje izkupiček, ne čas.
        const top = solved.reduce((a, b) => (b.score > a.score ? b : a));
        out.push({
          key: `f-${g}`,
          color: gameColor(g),
          title: `Največ točk: ${name}`,
          sub: shortDate(top.date),
          value: fmtInt(top.score),
        });
        continue;
      }
      const best = solved.reduce((a, b) => (b.totalMs < a.totalMs ? b : a));
      const extra =
        best.hintsUsed === 0
          ? best.mistakes === 0
            ? "brez napak"
            : "brez namigov"
          : `${best.hintsUsed} namig${best.hintsUsed === 1 ? "" : best.hintsUsed === 2 ? "a" : "i"}`;
      out.push({
        key: `f-${g}`,
        color: gameColor(g),
        title: `Najhitrejša: ${name}`,
        sub: `${shortDate(best.date)} · ${extra}`,
        value: formatDuration(best.totalMs),
      });
      if (tab !== "all") {
        const run = longestRun(solved.map((p) => p.date));
        if (run.end)
          out.push({
            key: `r-${g}`,
            color: gameColor(g),
            title: `Najdaljši niz: ${name}`,
            sub: `do ${shortDate(run.end)}`,
            value: String(run.len),
          });
      }
    }
    if (tab === "all") {
      const byDay = new Map<string, { sum: number; n: number }>();
      for (const p of plays) {
        if (!(STATS_GAMES as readonly string[]).includes(p.game)) continue;
        const r = byDay.get(p.date) ?? { sum: 0, n: 0 };
        r.sum += p.score;
        if (p.solved) r.n++;
        byDay.set(p.date, r);
      }
      let bestDay: [string, { sum: number; n: number }] | null = null;
      for (const e of byDay) if (!bestDay || e[1].sum > bestDay[1].sum) bestDay = e;
      if (bestDay && bestDay[1].sum > 0) {
        out.unshift({
          key: "day",
          color: "var(--foreground)",
          title: "Najvišji dnevni seštevek",
          sub: `${shortDate(bestDay[0])} · ${bestDay[1].n === 5 ? "vseh pet" : `${bestDay[1].n} od 5`}`,
          value: fmtInt(bestDay[1].sum),
        });
      }
    }
    return out;
  }, [plays, tab, present]);

  // Aktivnost: 12 tednov (ponedeljek–nedelja), štejemo rešene uganke na izdajo.
  const activity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of filtered) if (p.solved) counts.set(p.date, (counts.get(p.date) ?? 0) + 1);
    const [y, m, d] = today.split("-").map(Number);
    const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    const start = shift(today, -dow - 7 * 11);
    const cols: { date: string; n: number; future: boolean }[][] = [];
    for (let w = 0; w < 12; w++) {
      const col = [];
      for (let r = 0; r < 7; r++) {
        const date = shift(start, w * 7 + r);
        col.push({ date, n: counts.get(date) ?? 0, future: date > today });
      }
      cols.push(col);
    }
    return cols;
  }, [filtered, today]);
  const maxPerDay = tab === "all" ? 5 : 1;

  const perGame = present.map((g) => {
    const list = plays.filter((p) => p.game === g);
    const solved = list.filter((p) => p.solved);
    return {
      g,
      n: list.length,
      avg: list.length ? Math.round(list.reduce((a, p) => a + p.score, 0) / list.length) : null,
      time: solved.length
        ? Math.round(solved.reduce((a, p) => a + p.totalMs, 0) / solved.length)
        : null,
    };
  });

  return (
    <>
      <div
        className="-mx-5 mt-6 overflow-x-auto border-b border-border px-5 md:-mx-10 md:px-10"
        role="tablist"
        aria-label="Igre"
      >
        <div className="flex min-w-max gap-6">
          {["all", ...present].map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`relative py-3 text-[13px] font-bold ${tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t === "all" ? "Vse" : gameName(t)}
              {tab === t && (
                <span
                  className="absolute inset-x-0 bottom-[-1px] h-0.5"
                  style={{ background: colorOf(t) }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <Section
        title="Porazdelitev točk"
        right={filtered.length ? `povp. ${fmtInt(avgScore)}` : undefined}
      >
        {filtered.length === 0 ? (
          <p className="py-4 text-[13px] text-muted-foreground">Te igre še nisi odigral.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {SCORE_BUCKETS.map((label, i) => (
              <div
                key={label}
                className="grid grid-cols-[74px_1fr_28px] items-center gap-3 text-[13px]"
              >
                <span className="text-muted-foreground">{label}</span>
                <span className="h-2.5 overflow-hidden rounded-[2px] bg-muted">
                  <span
                    className="block h-full rounded-[2px]"
                    style={{
                      width: maxB ? `${(buckets[i] / maxB) * 100}%` : 0,
                      background:
                        i === topIdx && buckets[i] > 0 ? color : "var(--muted-foreground)",
                    }}
                  />
                </span>
                <span className="text-right font-bold tabular">{buckets[i]}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {records.length > 0 && (
        <Section title="Osebni rekordi">
          {records.map((r) => (
            <div
              key={r.key}
              className="grid grid-cols-[3px_1fr_auto] items-center gap-3 border-b border-border py-3.5"
            >
              <span className="h-10 self-stretch rounded-full" style={{ background: r.color }} />
              <div className="min-w-0">
                <div className="truncate font-serif text-[17px] font-bold">{r.title}</div>
                <div className="text-[12px] text-muted-foreground">{r.sub}</div>
              </div>
              <div className="font-serif text-[22px] font-black tabular">{r.value}</div>
            </div>
          ))}
        </Section>
      )}

      <Section title="Aktivnost" right="12 tednov">
        <div
          className="mt-3 grid max-w-[360px] grid-flow-col grid-rows-7 gap-[3px]"
          style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}
        >
          {activity.flat().map((c) => (
            <span
              key={c.date}
              title={`${formatDayMonthGenitive(c.date)}: ${c.n}`}
              className="aspect-square rounded-[1px]"
              style={{
                background: c.future
                  ? "transparent"
                  : c.n === 0
                    ? "var(--muted)"
                    : `color-mix(in oklab, ${tab === "all" ? "var(--foreground)" : color} ${Math.round(20 + 80 * Math.min(1, c.n / maxPerDay))}%, transparent)`,
              }}
            />
          ))}
        </div>
      </Section>

      <Section title="Po igrah">
        <div className="grid grid-cols-[3px_1fr_46px_46px_46px] gap-x-3 py-2 eyebrow text-muted-foreground">
          <span />
          <span />
          <span className="text-right">Igre</span>
          <span className="text-right">Povp.</span>
          <span className="text-right">Čas</span>
        </div>
        {perGame.map((r) => (
          <div
            key={r.g}
            className="grid grid-cols-[3px_1fr_46px_46px_46px] items-center gap-x-3 border-t border-border py-3 text-[13px] tabular"
          >
            <span className="h-6 rounded-full" style={{ background: gameColor(r.g) }} />
            <span className="font-serif text-[17px] font-bold">{gameName(r.g)}</span>
            <span className="text-right">{r.n}</span>
            <span className="text-right">{r.avg ?? "—"}</span>
            <span className="text-right">{r.time != null ? formatDuration(r.time) : "—"}</span>
          </div>
        ))}
      </Section>
      <div className="h-12" />
    </>
  );
}
