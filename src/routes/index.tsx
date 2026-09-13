import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getDailyBundle, getDayStats, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import {
  getPuzzleDate,
  puzzleNumber,
  formatCountdown,
  msUntilNextRelease,
} from "@/lib/time";
import { computeScore, pluralizePoints } from "@/lib/scoring";

import { dailyGames, bonusGames, DAILY_GAME_ORDER as DAILY_GAME_KEYS } from "@/lib/game-config";
import { CROSSWORDS } from "@/lib/crossword/config";
import { getDisabledGames } from "@/lib/availability.functions";
import { getCrosswordAvailability } from "@/lib/bonus.functions";
import { loadResult } from "@/lib/crossword/engine";

import { buildShareText, shareResult as doShare } from "@/lib/share";
import { GameCard } from "@/components/GameCard";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { StreakLabel } from "@/components/StreakLabel";
import { linkStreakAccount } from "@/lib/streak.functions";
import { EditorialFooter } from "@/components/EditorialFooter";
import { BrandBars } from "@/components/BrandBars";
import { supabase } from "@/integrations/supabase/client";
import { FiveOfFiveCelebration, type BarOrigin } from "@/components/FiveOfFiveCelebration";
import { FiveAmMoment } from "@/components/FiveAmMoment";
import { useEditionRollover } from "@/lib/use-edition-rollover";
import { useNewEditionStamp } from "@/lib/use-new-edition-stamp";
import { EditionLine } from "@/components/NewEditionStamp";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";
import { useScrollDepthTracking } from "@/lib/analytics/hooks";
import { track } from "@/lib/analytics/client";
import type { GameKey } from "@/lib/game-config";
import druzbeIcon from "@/assets/druzbe-icon.png.asset.json";
import { HowToStory } from "@/components/story/HowToStory";
import { CommunityPulse } from "@/components/CommunityPulse";
import { HomeArchiveSections } from "@/components/HomeArchiveSections";
import { getSiteSettings } from "@/lib/site-settings.functions";
import { ThemeToggle } from "@/components/ThemeToggle";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Top5ob5 · Pet dnevnih slovenskih miselnih ugank" },
      {
        name: "description",
        content:
          "Pet novih slovenskih miselnih ugank vsak dan ob 5.00 zjutraj — enakih za vse. Igraj sam ali tekmuj s prijatelji v zasebni Družbi.",
      },
      { property: "og:title", content: "Top5ob5 · Pet dnevnih slovenskih miselnih ugank" },
      {
        property: "og:description",
        content:
          "Pet novih slovenskih miselnih ugank vsak dan ob 5.00 zjutraj — enakih za vse. Igraj sam ali tekmuj s prijatelji v zasebni Družbi.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://5ob5.si/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://5ob5.si/" }],
  }),
  component: HomePage,
});

function HomePage() {
  const [playerId, setPlayerId] = useState<string>("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [labelIdx, setLabelIdx] = useState(0);
  const [story, setStory] = useState(false);
  const date = getPuzzleDate();
  const navigate = Route.useNavigate();
  useScrollDepthTracking();
  const editionStamp = useNewEditionStamp();
  const {
    rollover,
    clear: clearRollover,
    triggerDemo: trigger5am,
    swap: swapEdition,
    debugButton: show5amDebug,
  } = useEditionRollover();


  useEffect(() => {
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    ensurePlayer({ data: { playerId: rec.id } }).catch(() => {});
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) linkStreakAccount({ data: { playerId: rec.id } }).catch(() => {});
    });
    const sub = supabase.auth.onAuthStateChange((_, s) => setSignedIn(!!s));
    return () => sub.data.subscription.unsubscribe();
  }, []);

  // Vodena predstavitev se NIKOLI ne odpre samodejno — samo prek gumba "Kako igrati"
  // oz. ob prvem vstopu v igro (glej GameExplainer).


  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = setInterval(() => setMs(msUntilNextRelease()), 1000);
    const l = setInterval(() => setLabelIdx((v) => (v + 1) % 2), 5000);
    return () => {
      clearInterval(t);
      clearInterval(l);
    };
  }, []);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
    enabled: !!playerId,
  });
  const stats = useQuery({
    queryKey: ["day-stats", date],
    queryFn: () => getDayStats({ data: { date } }),
    refetchInterval: 60_000,
  });

  const plays = new Map<
    string,
    {
      solved: boolean;
      gaveUp: boolean;
      duration_ms: number | null;
      penalty_ms: number;
      hints_used: number;
    }
  >();
  let editorName: string | null = null;
  if (bundle.data && bundle.data.ready) {
    for (const p of bundle.data.plays) {
      plays.set(p.game, {
        solved: p.solved,
        gaveUp: p.gave_up,
        duration_ms: p.duration_ms,
        penalty_ms: p.penalty_ms,
        hints_used: p.hints_used ?? 0,
      });
    }
    editorName = (bundle.data as unknown as { editorName?: string | null }).editorName ?? null;
  }

  const siteSettings = useQuery({
    queryKey: ["site-settings"],
    queryFn: () => getSiteSettings(),
    staleTime: 5 * 60 * 1000,
  });
  const archiveEnabled = siteSettings.data?.archiveEnabled === true;


  const availability = useQuery({
    queryKey: ["disabled-games", date],
    queryFn: () => getDisabledGames({ data: { date } }),
    staleTime: 60 * 1000,
  });
  const disabledKeys: string[] = availability.data?.disabled ?? [];
  const isVisible = (key: string) => !disabledKeys.includes(key);
  const visibleBonus = bonusGames().filter((g) => isVisible(g.key));

  // Neobvezne križanke: prikažemo samo tiste, ki so za ta dan res načrtovane.
  const crosswordAvail = useQuery({
    queryKey: ["crossword-availability", date],
    queryFn: () => getCrosswordAvailability({ data: { date } }),
    staleTime: 5 * 60 * 1000,
  });
  const crosswordIds = crosswordAvail.data?.puzzleIds ?? {};
  const visibleCrosswords = (["mini", "midi", "skandi"] as const).filter(
    (v) => isVisible(v) && !!crosswordIds[v],
  );
  // Ista uganka za več dni (npr. skandinavka za cel vikend) ostane rešena.
  const [solvedCrosswords, setSolvedCrosswords] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const v of ["mini", "midi", "skandi"] as const) {
      const id = crosswordIds[v];
      if (id) next[v] = !!loadResult(id);
    }
    setSolvedCrosswords(next);
  }, [crosswordIds.mini, crosswordIds.midi, crosswordIds.skandi]);
  const visibleDaily = dailyGames().filter((g) => isVisible(g.key));
  const activeDailyKeys = DAILY_GAME_KEYS.filter((k) => isVisible(k));



  function cardState(key: string): React.ComponentProps<typeof GameCard>["state"] {
    const p = plays.get(key);
    if (!p) return { kind: "todo" };
    if (p.solved)
      return {
        kind: "done",
        score: computeScore({
          solved: true,
          durationMs: p.duration_ms ?? 0,
          hintsUsed: p.hints_used,
        }),
      };
    if (p.gaveUp) return { kind: "revealed" };
    return { kind: "inProgress" };
  }

  const solvedDaily = activeDailyKeys.filter((k) => plays.get(k)?.solved).length;
  const allSolved = activeDailyKeys.length > 0 && solvedDaily === activeDailyKeys.length;
  const totalPoints = activeDailyKeys.reduce((sum, k) => {
    const p = plays.get(k);
    if (!p?.solved) return sum;
    return (
      sum +
      computeScore({ solved: true, durationMs: p.duration_ms ?? 0, hintsUsed: p.hints_used })
    );
  }, 0);
  const totalDailyMs = activeDailyKeys.reduce((sum, k) => {
    const p = plays.get(k);
    if (!p?.solved) return sum;
    return sum + (p.duration_ms ?? 0) + (p.penalty_ms ?? 0);
  }, 0);


  /* --- 5/5 praznovanje: shared-element animacija iz dejanskih črtic --- */
  const barsHostRef = useRef<HTMLDivElement | null>(null);
  const [celebration, setCelebration] = useState<BarOrigin[] | null>(null);
  const [barsHidden, setBarsHidden] = useState(false);
  const armedRef = useRef(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("celebrationPreview") !== "1") return;
    const isAdmin = !!window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (import.meta.env.DEV || isAdmin) setPreview(true);
  }, []);

  const wantsCelebration =
    preview ||
    (allSolved &&
      typeof window !== "undefined" &&
      (() => {
        try {
          return (
            sessionStorage.getItem("t5:celebrate") === date &&
            localStorage.getItem(`t5:celebrationPlayed:${date}`) !== "1"
          );
        } catch {
          return false;
        }
      })());

  useLayoutEffect(() => {
    if (!wantsCelebration || armedRef.current || celebration) return;
    const host = barsHostRef.current;
    if (!host) return;
    let id = 0;
    const attempt = () => {
      // Počakaj, da uvodni splash izgine — sicer animacija teče skrita.
      if (document.querySelector("[data-splash]")) {
        id = requestAnimationFrame(attempt);
        return;
      }
      const nodes = host.querySelectorAll<HTMLElement>("[data-brand-bar]");
      if (nodes.length !== 5) {
        id = requestAnimationFrame(attempt);
        return;
      }
      armedRef.current = true;
      const origins: BarOrigin[] = Array.from(nodes).map((n) => {
        const r = n.getBoundingClientRect();
        return {
          key: n.dataset.brandBar as GameKey,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
        };
      });
      setBarsHidden(true);
      setCelebration(origins);
      if (!preview) {
        try {
          sessionStorage.removeItem("t5:celebrate");
          localStorage.setItem(`t5:celebrationPlayed:${date}`, "1");
        } catch {
          /* ignore */
        }
      }
    };
    id = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(id);
  }, [wantsCelebration, celebration, date, preview]);

  const celebrationPlays: Partial<
    Record<GameKey, { solved: boolean; gaveUp: boolean; totalMs: number; hintsUsed: number }>
  > = {};
  for (const k of activeDailyKeys) {
    const p = plays.get(k);
    if (!p) continue;
    celebrationPlays[k] = {
      solved: p.solved,
      gaveUp: false,
      totalMs: (p.duration_ms ?? 0) + (p.penalty_ms ?? 0),
      hintsUsed: 0,
    };
  }

  const countdownLabel = allSolved
    ? "Nova izdaja čez"
    : labelIdx === 0
      ? "Nova izdaja čez"
      : "Današnja uganka na voljo še";

  async function shareResult() {
    const dayPlays: Record<
      string,
      { solved: boolean; gaveUp: boolean; totalMs: number; hintsUsed: number }
    > = {};
    for (const k of activeDailyKeys) {
      const p = plays.get(k);
      if (!p) continue;
      dayPlays[k] = {
        solved: p.solved,
        gaveUp: false,
        totalMs: (p.duration_ms ?? 0) + (p.penalty_ms ?? 0),
        hintsUsed: 0,
      };
    }
    track("result_share_clicked", { source: "homepage", solved_count: solvedDaily });
    try {
      await doShare(buildShareText(date, dayPlays));
      track("result_share_success", { source: "homepage" });
    } catch {
      track("result_share_failed", { source: "homepage" });
    }
  }


  return (
    <main className="min-h-screen bg-background pb-24">
      {story && (
        <HowToStory
          onClose={() => setStory(false)}
          onFinish={() => {
            setStory(false);
            navigate({ to: "/igra/$game", params: { game: "povezave" } });
          }}
        />
      )}
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pt-4 md:pt-6">
        {/* Top utility bar */}
        <div className="flex items-center justify-between gap-3 eyebrow">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setStory(true)}
              className="text-muted-foreground shrink-0 whitespace-nowrap"
            >
              Kako igrati
            </button>
            <ThemeToggle className="-ml-1" />
          </div>
          <div className="flex items-center gap-3">
            {signedIn && (
              <Link to="/nastavitve" className="text-muted-foreground shrink-0">
                Nastavitve
              </Link>
            )}
            <Link
              to={signedIn ? "/druzbe" : "/prijava"}
              aria-label="Družbe"
              className="flex items-center gap-1.5 text-foreground shrink-0 whitespace-nowrap"
            >
              <img src={druzbeIcon.url} alt="" aria-hidden className="h-5 w-5 sm:h-[22px] sm:w-[22px] object-contain" />
              {!signedIn && (
                <>
                  <span>Družbe</span>
                  <span aria-hidden className="text-muted-foreground">›</span>
                </>
              )}
            </Link>
          </div>
        </div>


        {/* Masthead — uredniška glava izdaje */}
        <header className="mt-3 border-t-2 border-b border-foreground pt-6 pb-5 md:pt-8 md:pb-6 text-center">
          <h1 className="font-serif text-[2.6rem] leading-[0.88] md:text-6xl lg:text-7xl font-black tracking-[-0.03em]">
            Top5<span className="italic font-normal tracking-[-0.01em]">ob</span>5
          </h1>
          <EditionLine date={date} number={puzzleNumber(date)} stamp={editionStamp.active && !rollover} />

          {editorName && (
            <p className="mt-3 font-serif text-[13px] md:text-sm italic text-muted-foreground">
              Danes pripravil{" "}
              <span className="not-italic text-foreground font-semibold">{editorName}</span>
            </p>
          )}
        </header>


        {/* Section header */}
        <div className="mt-6 md:mt-5 flex h-7 items-center justify-between gap-3 border-b border-foreground pb-2">
          <h2 className="eyebrow text-foreground">Današnje uganke</h2>
          <div className="flex items-center gap-3">
            <div ref={barsHostRef} className="flex items-center">
              <BrandBars
                variant="progress"
                size="sm"
                invisible={barsHidden}
                solved={
                  preview
                    ? [...activeDailyKeys]
                    : activeDailyKeys.filter((k) => plays.get(k)?.solved)
                }
              />
            </div>
            <span className="text-[11px] text-muted-foreground tabular tracking-wide">
              {solvedDaily}/{activeDailyKeys.length}
            </span>
            <StreakLabel playerId={playerId} />
          </div>
        </div>

        <section className="mt-0 divide-y divide-border">
          {visibleDaily.map((game, i) => (
            <GameCard key={game.key} game={game} state={cardState(game.key)} index={i} />
          ))}
        </section>

        {archiveEnabled && (
          <div className="border-t border-border py-4 text-center">
            <Link to="/arhiv" className="eyebrow border-b border-foreground">
              Igraj več iger ›
            </Link>
          </div>
        )}




        {/* Countdown — centriran uredniški pas */}
        <section className="mt-6 md:mt-8 border-t border-b border-border py-5 text-center">
          {allSolved ? (
            <>
              <div className="eyebrow text-muted-foreground">
                {solvedDaily}/{activeDailyKeys.length} rešeno · <span className="tabular font-bold">{pluralizePoints(totalPoints)}</span>
              </div>
              <div className="mt-2 tabular-nums font-serif font-black text-4xl md:text-5xl tracking-tight">
                {ms === null ? "--:--:--" : formatCountdown(ms)}
              </div>
              <button onClick={shareResult} className="mt-3 eyebrow border-b border-foreground">
                Deli rezultat →
              </button>
            </>
          ) : (
            <>
              <div className="grid h-4 place-items-center overflow-hidden">
                <div key={countdownLabel} className="t5-pulse-in eyebrow text-muted-foreground">
                  {countdownLabel}
                </div>
              </div>
              <div className="mt-2 tabular-nums font-serif font-black text-4xl md:text-5xl tracking-tight">
                {ms === null ? "--:--:--" : formatCountdown(ms)}
              </div>
            </>
          )}
        </section>

        {archiveEnabled && <HomeArchiveSections today={date} playerId={playerId} />}

        <CommunityPulse date={date} solvedToday={solvedDaily} totalToday={activeDailyKeys.length} />

        {/* Poskusi tudi — občasne uganke */}
        {(visibleBonus.length > 0 || visibleCrosswords.length > 0) && (
          <div className="mt-8 flex items-baseline justify-between border-b border-foreground pb-2">
            <h2 className="eyebrow text-foreground">Poskusi tudi</h2>
            <span className="text-[11px] text-muted-foreground tracking-wide">Občasno</span>
          </div>
        )}
        <section className="divide-y divide-border">
          {visibleBonus.map((game, i) => (
            <GameCard
              key={game.key}
              game={game}
              state={cardState(game.key)}
              index={DAILY_GAME_KEYS.length + i}
              hideMeta
            />
          ))}
          {visibleCrosswords.map((v) => {
            const cw = CROSSWORDS[v];
            return (
              <Link
                key={v}
                to="/krizanka/$variant"
                params={{ variant: v }}
                className="group grid grid-cols-[3px_auto_1fr_auto] items-center gap-4 sm:gap-5 py-[18px] sm:py-6 md:py-6 active:opacity-70 transition-opacity"
              >
                <span
                  aria-hidden
                  className="self-center h-14 sm:h-16 rounded-sm"
                  style={{ backgroundColor: `var(--${cw.color})` }}
                />
                <CrosswordIcon
                  variant={v}
                  size={40}
                  className="text-foreground shrink-0 !w-10 !h-10 sm:!w-[52px] sm:!h-[52px]"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight leading-tight truncate">
                    {cw.name}
                  </h3>
                  <p className="mt-0.5 text-[13px] sm:text-[15px] text-muted-foreground leading-snug truncate">
                    {solvedCrosswords[v] ? "Rešeno — poglej rešitev" : cw.shortHow}
                  </p>
                </div>

                <span
                  aria-hidden
                  className="self-center text-2xl sm:text-3xl text-muted-foreground shrink-0 leading-none"
                >
                  ›
                </span>
              </Link>
            );
          })}
        </section>





      </div>
      {celebration && (
        <FiveOfFiveCelebration
          origins={celebration}
          date={date}
          totalMs={totalDailyMs}
          totalPoints={totalPoints}
          plays={celebrationPlays}
          onClose={() => {
            setCelebration(null);
            setBarsHidden(false);
          }}
        />
      )}
      {rollover && !celebration && (
        <FiveAmMoment
          oldNumber={rollover.oldNumber}
          newNumber={rollover.newNumber}
          newDate={rollover.newDate}
          boundaryAt={rollover.boundaryAt}
          ready={!bundle.isFetching}
          onSwap={swapEdition}
          onDone={clearRollover}
        />
      )}
      {show5amDebug && !rollover && (
        <button
          onClick={trigger5am}
          className="fixed bottom-5 left-5 z-[90] rounded-[var(--r-sm)] border border-foreground bg-background px-3 py-2 eyebrow"
        >
          Sproži 5AM
        </button>
      )}
      <EditorialFooter />
    </main>
  );
}
