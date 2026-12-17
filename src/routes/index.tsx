import { getPromoConfig } from "@/lib/promo.functions";
import { activePriceOffer, DEFAULT_PROMO, isOfferLive } from "@/lib/promo-config";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdventCard, XmasStar, XmasCountdownLine } from "@/components/AdventCard";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getDailyBundle, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import {
  getPuzzleDate,
  puzzleNumber,
  msUntilNextRelease,
} from "@/lib/time";
import { computeScore } from "@/lib/scoring";

import { dailyGames, bonusGames, DAILY_GAME_ORDER as DAILY_GAME_KEYS } from "@/lib/game-config";
import { CROSSWORDS } from "@/lib/crossword/config";
import { getDisabledGames } from "@/lib/availability.functions";
import { getCrosswordAvailability } from "@/lib/bonus.functions";
import { loadResult } from "@/lib/crossword/engine";

import { buildShareText, shareResult as doShare } from "@/lib/share";
import { GameCard } from "@/components/GameCard";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { KraljiceIcon } from "@/components/icons/KraljiceIcon";
import { UPCOMING_GAMES, SudokuGlyph } from "@/components/OfferSheet";
import { HomeShelves } from "@/components/HomeShelves";
import { WhatsNew } from "@/components/WhatsNew";
const SOON_KEYS: string[] = ["cvetober", "lestvica"];

type NewGameKey = "kraljice" | "puscice" | "sudoku" | "mozaik";

/** Prebere današnji shranjeni rezultat nove igre in vrne točke (ali null). */
function newGameScore(game: NewGameKey, day: string): number | null {
  const keys = game === "sudoku" ? [`t5:sudoku6:${day}`, `t5:sudoku9:${day}`] : [`t5:${game}:${day}`];
  let best: number | null = null;
  for (const k of keys) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const s = JSON.parse(raw) as { start?: number; end?: number; hints?: number; h?: number };
      if (typeof s.end !== "number" || typeof s.start !== "number") continue;
      const score = computeScore({ solved: true, durationMs: s.end - s.start, hintsUsed: s.hints ?? s.h ?? 0 });
      best = best === null ? score : Math.max(best, score);
    } catch { /* optional */ }
  }
  return best;
}

function markNewGameSeen(game: NewGameKey) {
  try { localStorage.setItem(`t5:seen:${game}`, "1"); } catch { /* optional */ }
}

function NovoBadge({ game }: { game: NewGameKey }) {
  const [state, setState] = useState<{ seen: boolean; score: number | null }>({ seen: false, score: null });
  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(`t5:seen:${game}`) === "1"; } catch { /* optional */ }
    setState({ seen, score: newGameScore(game, getPuzzleDate()) });
  }, [game]);
  if (state.score !== null)
    return <span className="shrink-0 self-center text-sm font-bold tabular-nums text-foreground">{state.score}</span>;
  return (
    <span className="flex flex-col items-center gap-1.5 self-center">
      {!state.seen && <span
        className="rounded-full px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.12em]"
        style={{ backgroundColor: "var(--novo)", color: "var(--novo-foreground)" }}
      >
        Novo
      </span>}
      <span aria-hidden className="text-[30px] font-bold leading-none text-muted-foreground">›</span>
    </span>
  );
}
import { MozaikIcon } from "@/components/icons/MozaikIcon";
import { PusciceIcon } from "@/components/icons/PusciceIcon";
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

import { HowToStory } from "@/components/story/HowToStory";
import { HomeArchiveSections } from "@/components/HomeArchiveSections";
import { getSiteSettings } from "@/lib/site-settings.functions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HomeNavigation } from "@/components/HomeNavigation";
import { SectionHeader } from "@/components/SectionHeader";
import { HomeStatsStrip } from "@/components/HomeStatsStrip";
import { AdSlot } from "@/components/AdSlot";
import { Button } from "@/components/ui/button";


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
    return () => {
      clearInterval(t);
    };
  }, []);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
    enabled: !!playerId,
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
  const nextDailyIndex = visibleDaily.findIndex((g) => {
    const state = cardState(g.key);
    return state.kind === "todo" || state.kind === "inProgress";
  });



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
  const [soon, setSoon] = useState<string | null>(null);
  const promoQ = useQuery({ queryKey: ["promo"], queryFn: () => getPromoConfig(), staleTime: 60_000 });
  const promoCfg = promoQ.data ?? DEFAULT_PROMO;
  const promoToday = getPuzzleDate();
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
    <main className="min-h-screen bg-background pb-24 xl:pb-0">
      <WhatsNew />
      {story && (
        <HowToStory
          onClose={() => setStory(false)}
          onFinish={() => {
            setStory(false);
            navigate({ to: "/igra/$game", params: { game: "povezave" } });
          }}
        />
      )}
      <HomeNavigation onHowTo={() => setStory(true)} streak={<StreakLabel playerId={playerId} />} />
      <div className="mx-auto max-w-md px-6 pt-5 md:max-w-[808px] md:px-10 xl:max-w-[1180px] xl:px-0 xl:pt-0">
        {/* Top utility bar */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 eyebrow xl:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost"
              onClick={() => setStory(true)}
              className="h-auto rounded-none p-0 text-[11px] font-bold text-muted-foreground shrink-0 whitespace-nowrap uppercase hover:bg-transparent"
            >
              Kako igrati
            </Button>
            <ThemeToggle className="-ml-1" />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <StreakLabel playerId={playerId} />
            <span aria-hidden className="h-3 w-px bg-border" />
            <Link
              to={signedIn ? "/druzbe" : "/prijava"}
              className="flex items-center gap-1 text-foreground shrink-0 whitespace-nowrap"
            >
              <span>Družbe</span>
              <span aria-hidden className="text-muted-foreground">›</span>
            </Link>
          </div>
        </div>


        {/* Masthead — uredniška glava izdaje */}
        <header className="mt-[18px] border-b border-foreground pb-6 text-center md:mt-9 md:pb-7 xl:mt-11">
          <XmasStar />
          <h1 className="font-serif text-[48px] font-black leading-none md:text-[52px]">
            Top5<span className="italic font-normal">ob</span>5
          </h1>
          <div ref={barsHostRef} className="mt-4 flex justify-center">
            <BrandBars variant="progress" size="lg" invisible={barsHidden} solved={preview ? [...activeDailyKeys] : activeDailyKeys.filter((k) => plays.get(k)?.solved)} />
          </div>
          <EditionLine date={date} number={puzzleNumber(date)} stamp={editionStamp.active && !rollover} />

          <XmasCountdownLine />
          {editorName && <span className="sr-only">Danes pripravil {editorName}</span>}
        </header>


        <AdventCard />
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-14">
        <div>
        <SectionHeader className="mt-[30px] xl:mt-8" title="Današnje uganke" aside={<><strong className="text-foreground">{solvedDaily}</strong> od {activeDailyKeys.length}</>} />
        <section className="mt-2.5 space-y-2.5">
          {visibleDaily.map((game, i) => (
            <GameCard key={game.key} game={game} state={cardState(game.key)} index={i} next={i === nextDailyIndex} />
          ))}
        </section>

        </div>
        <aside className="hidden xl:mt-8 xl:block">
        <HomeStatsStrip playerId={playerId} ms={ms} points={totalPoints} />

        {allSolved && (
          <Button variant="ghost" onClick={shareResult} className="mt-3 h-auto p-0 eyebrow">
            Deli rezultat →
          </Button>
        )}
        <AdSlot variant="rectangle" className="mt-12" />
        </aside>
        </div>
        <AdSlot variant="banner" className="mt-12" />

        {/* Poskusi tudi — občasne uganke */}
        {(
          <SectionHeader className="mt-12" title="Več iger" aside="Ne štejejo v niz" />
        )}
        <section className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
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
                to="/igra/krizanka/$variant"
                params={{ variant: v }}
                className="group grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
                style={{ backgroundColor: `var(--${cw.color}-soft)` }}
              >
                <span
                  aria-hidden
                  className="h-[52px] self-center rounded-[2px]"
                  style={{ backgroundColor: `var(--${cw.color})` }}
                />
                <CrosswordIcon
                  variant={v}
                  size={40}
                  className="shrink-0 text-foreground"
                />
                <div className="min-w-0">
                  <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">
                    {cw.name}
                  </h3>
                  <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">
                    {solvedCrosswords[v] ? "Rešeno — poglej rešitev" : cw.shortHow}
                  </p>
                </div>

                <span
                  aria-hidden
                  className="self-center shrink-0 text-[30px] font-bold leading-none text-muted-foreground"
                >
                  ›
                </span>
              </Link>
            );
          })}
          {promoCfg.games.kraljice !== "hidden" && <Link
            to="/igra/kraljice"
            onClick={() => markNewGameSeen("kraljice")}
            className="group grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
            style={{ backgroundColor: "var(--kraljice-soft)" }}
          >
            <span aria-hidden className="h-[52px] self-center rounded-[2px]" style={{ backgroundColor: "var(--kraljice)" }} />
            <KraljiceIcon />
            <div className="min-w-0">
              <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">Kraljice</h3>
              <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.</p>
            </div>
            <NovoBadge game="kraljice" />
          </Link>}
          {promoCfg.games.puscice !== "hidden" && <Link
            to="/igra/puscice"
            onClick={() => markNewGameSeen("puscice")}
            className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
            style={{ backgroundColor: "var(--puscice-soft)" }}
          >
            <span aria-hidden className="h-[52px] self-center rounded-[2px]" style={{ backgroundColor: "var(--puscice)" }} />
            <PusciceIcon />
            <div className="min-w-0">
              <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">Puščice</h3>
              <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">18 × 18 · nova plošča vsak dan · ~8 min</p>
            </div>
            <NovoBadge game="puscice" />
          </Link>}
          {promoCfg.games.sudoku !== "hidden" && <Link
            to="/igra/sudoku"
            onClick={() => markNewGameSeen("sudoku")}
            className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
            style={{ backgroundColor: "var(--sudoku-soft)" }}
          >
            <span aria-hidden className="h-[52px] self-center rounded-[2px]" style={{ backgroundColor: "var(--sudoku)" }} />
            <span className="grid h-11 w-11 place-items-center"><SudokuGlyph /></span>
            <div className="min-w-0">
              <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">Sudoku</h3>
              <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">6 × 6 ali 9 × 9 · ~5–12 min</p>
            </div>
            <NovoBadge game="sudoku" />
          </Link>}
          {promoCfg.games.mozaik !== "hidden" && <Link
            to="/igra/mozaik"
            onClick={() => markNewGameSeen("mozaik")}
            className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
            style={{ backgroundColor: "var(--mozaik-soft)" }}
          >
            <span aria-hidden className="h-[52px] self-center rounded-[2px]" style={{ backgroundColor: "var(--mozaik)" }} />
            <MozaikIcon />
            <div className="min-w-0">
              <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">Mozaik</h3>
              <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">30 ploščic · ~4 min</p>
            </div>
            <NovoBadge game="mozaik" />
          </Link>}
          {UPCOMING_GAMES.filter((g) => SOON_KEYS.includes(g.key) && promoCfg.games[g.key] !== "hidden").map((g) => (
            <button
              key={g.key}
              onClick={() => { setSoon(g.name); window.setTimeout(() => setSoon(null), 2600); }}
              className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 text-left opacity-80 active:opacity-60"
              style={{ backgroundColor: `var(--${g.key}-soft)` }}
            >
              <span aria-hidden className="h-[52px] self-center rounded-[2px]" style={{ backgroundColor: `var(--${g.key})` }} />
              <span className="grid h-11 w-11 place-items-center">
                {g.icon ? <img src={g.icon} alt="" className="h-10 w-10 object-contain dark:[filter:invert(1)_hue-rotate(180deg)]" /> : <SudokuGlyph />}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-serif text-[20px] font-black leading-[1.05]">{g.name}</span>
                <span className="mt-1 block truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">{g.meta}</span>
              </span>
              <span className="self-center rounded-full bg-foreground px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.12em] text-background">Kmalu</span>
            </button>
          ))}
        </section>
        {soon && <div role="status" className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit max-w-[90vw] rounded-[10px] bg-foreground px-4 py-2.5 text-[14px] font-bold text-background shadow-lg">{soon} prihaja kmalu.</div>}
        <AdSlot variant="rectangle" className="mt-12 xl:hidden" />
        <HomeShelves today={date} playerId={playerId} />
        {archiveEnabled && <HomeArchiveSections today={date} playerId={playerId} />}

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
