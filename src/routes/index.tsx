import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBundle, getDayStats, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate, formatDateSlovenianGenitiveUpper, puzzleNumber, formatCountdown, msUntilNextRelease, formatDuration } from "@/lib/time";
import { dailyGames, bonusGames, DAILY_GAME_KEYS } from "@/lib/game-config";
import { GameCard } from "@/components/GameCard";
import { EditorialFooter } from "@/components/EditorialFooter";
import { BrandBars } from "@/components/BrandBars";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Top5 ob 5 — dnevne miselne uganke v slovenščini" },
      { name: "description", content: "Vsak dan ob 5. uri zjutraj pet novih miselnih ugank. Enakih za vse igralce. Igraj sam ali tekmuj s prijatelji v zasebni Družbi." },
      { property: "og:title", content: "Top5 ob 5 — dnevne miselne uganke" },
      { property: "og:description", content: "Pet dnevnih miselnih ugank v slovenščini. Igraj sam ali tekmuj s prijatelji v zasebni Družbi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [playerId, setPlayerId] = useState<string>("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [labelIdx, setLabelIdx] = useState(0);
  const date = getPuzzleDate();

  useEffect(() => {
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    ensurePlayer({ data: { playerId: rec.id } }).catch(() => {});
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const sub = supabase.auth.onAuthStateChange((_, s) => setSignedIn(!!s));
    return () => sub.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = setInterval(() => setMs(msUntilNextRelease()), 1000);
    const l = setInterval(() => setLabelIdx((v) => (v + 1) % 2), 5000);
    return () => { clearInterval(t); clearInterval(l); };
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

  const plays = new Map<string, { solved: boolean; duration_ms: number | null; penalty_ms: number }>();
  let editorName: string | null = null;
  if (bundle.data && bundle.data.ready) {
    for (const p of bundle.data.plays) {
      plays.set(p.game, { solved: p.solved, duration_ms: p.duration_ms, penalty_ms: p.penalty_ms });
    }
    editorName = (bundle.data as unknown as { editorName?: string | null }).editorName ?? null;
  }

  const solvedDaily = DAILY_GAME_KEYS.filter((k) => plays.get(k)?.solved).length;
  const allSolved = solvedDaily === DAILY_GAME_KEYS.length;
  const totalDailyMs = DAILY_GAME_KEYS.reduce((sum, k) => {
    const p = plays.get(k);
    if (!p?.solved) return sum;
    return sum + (p.duration_ms ?? 0) + (p.penalty_ms ?? 0);
  }, 0);

  const countdownLabel = allSolved
    ? "Nova izdaja čez"
    : labelIdx === 0
    ? "Nova izdaja čez"
    : "Današnja uganka na voljo še";

  async function shareResult() {
    if (typeof navigator === "undefined") return;
    const text = `Top5 ob 5 №${puzzleNumber(date)} — ${solvedDaily}/5 · ${formatDuration(totalDailyMs)}\nhttps://petobpet.lovable.app`;
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string; url?: string }) => Promise<void> };
    try {
      if (typeof nav.share === "function") {
        await nav.share({ title: "Top5 ob 5", text, url: "https://petobpet.lovable.app" });
      } else if (nav.clipboard) {
        await nav.clipboard.writeText(text);
        alert("Rezultat kopiran.");
      }
    } catch { /* user cancelled */ }
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md md:max-w-2xl lg:max-w-3xl px-5 md:px-8 pt-4 md:pt-6">
        {/* Top utility bar */}
        <div className="flex items-center justify-between eyebrow text-muted-foreground">
          <span>{formatDateSlovenianGenitiveUpper(date)}</span>
          <Link to={signedIn ? "/druzbe" : "/prijava"} className="hover:text-foreground">
            {signedIn ? "Moje družbe" : "Družbe"}
          </Link>
        </div>

        {/* Compact masthead — dve vrstici, serifno */}
        <header className="mt-2 border-t border-b border-foreground py-3 md:py-4 text-center">
          <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-[0.9]">
            Top5<span className="italic font-normal">ob</span>5
          </h1>
          <div className="mt-2 flex justify-center">
            <BrandBars variant="static" size="md" />
          </div>
          <p className="mt-2 eyebrow text-muted-foreground">
            Dnevna izdaja · ŠT. {puzzleNumber(date)}
          </p>
          {editorName && (
            <p className="mt-1 font-serif text-sm md:text-base italic text-muted-foreground">
              Danes pripravil <span className="not-italic text-foreground font-semibold">{editorName}</span>
            </p>
          )}
        </header>

        {/* Section header */}
        <div className="mt-4 md:mt-5 flex items-center justify-between border-b border-foreground pb-2">
          <h2 className="eyebrow">Današnje uganke</h2>
          <div className="flex items-center gap-3">
            <BrandBars
              variant="progress"
              size="sm"
              solved={DAILY_GAME_KEYS.filter((k) => plays.get(k)?.solved)}
            />
            <span className="eyebrow text-muted-foreground tabular">{solvedDaily}/5</span>
          </div>
        </div>

        <section className="divide-y divide-border">
          {dailyGames().map((game, i) => {
            const play = plays.get(game.key);
            const gameStats = stats.data?.[game.key];
            const state: React.ComponentProps<typeof GameCard>["state"] = play?.solved
              ? { kind: "done", totalMs: (play.duration_ms ?? 0) + (play.penalty_ms ?? 0) }
              : play
              ? { kind: "inProgress" }
              : { kind: "todo" };
            return (
              <GameCard
                key={game.key}
                game={game}
                state={state}
                index={i + 1}
                playersToday={gameStats?.solved ?? 0}
              />
            );
          })}
        </section>

        {/* Countdown / completion block */}
        <section className="mt-8 md:mt-10">
          {allSolved ? (
            <div className="rounded-2xl border-2 border-foreground bg-card p-5 md:p-6 text-center">
              <div className="font-serif text-3xl md:text-4xl lg:text-5xl font-black tracking-tight">
                5/5 REŠENO
              </div>
              <div className="mt-1 eyebrow text-muted-foreground">
                Skupni čas <span className="text-foreground tabular font-bold">{formatDuration(totalDailyMs)}</span>
              </div>
              <button
                onClick={shareResult}
                className="mt-4 inline-flex rounded-2xl bg-foreground text-background px-6 h-12 items-center text-sm md:text-base font-bold"
              >
                Deli rezultat
              </button>
              <div className="mt-5 pt-4 border-t border-border">
                <div className="eyebrow text-muted-foreground">Nova izdaja čez</div>
                <div className="mt-1 tabular-nums font-serif font-bold text-4xl md:text-5xl tracking-tight">
                  {ms === null ? "--:--:--" : formatCountdown(ms)}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center relative">
              <div className="eyebrow text-muted-foreground h-4 relative">
                <span
                  key={countdownLabel}
                  className="absolute inset-0 animate-[cdfade_0.4s_ease-out]"
                >
                  {countdownLabel}
                </span>
              </div>
              <div className="mt-3 tabular-nums font-serif font-bold text-5xl md:text-6xl lg:text-7xl tracking-tight">
                {ms === null ? "--:--:--" : formatCountdown(ms)}
              </div>
              <style>{`@keyframes cdfade{0%{opacity:0;transform:translateY(3px)}100%{opacity:1;transform:translateY(0)}}`}</style>
            </div>
          )}
        </section>

        {/* Poskusi tudi — občasne uganke */}
        <div className="mt-10 flex items-baseline justify-between border-b border-foreground pb-2">
          <h2 className="eyebrow">Poskusi tudi</h2>
          <span className="eyebrow text-muted-foreground">Občasno</span>
        </div>
        <section className="divide-y divide-border">
          {bonusGames().map((game) => {
            const play = plays.get(game.key);
            const state: React.ComponentProps<typeof GameCard>["state"] = play?.solved
              ? { kind: "done", totalMs: (play.duration_ms ?? 0) + (play.penalty_ms ?? 0) }
              : play
              ? { kind: "inProgress" }
              : { kind: "todo" };
            return <GameCard key={game.key} game={game} state={state} hideMeta />;
          })}
        </section>

        {/* Družbe CTA */}
        <section className="mt-10 border-t border-foreground pt-5 text-center">
          <div className="eyebrow text-muted-foreground">Družbe</div>
          <p className="mt-2 font-serif text-xl md:text-2xl leading-tight">
            Premagaj sodelavca za sosednjo mizo.
          </p>
          <p className="mt-2 text-sm md:text-base text-muted-foreground">
            Ustvari zasebno družbo in tekmuj s prijatelji, družino ali ekipo.
          </p>
          <Link
            to={signedIn ? "/druzbe" : "/prijava"}
            className="mt-4 inline-flex rounded-2xl bg-foreground text-background px-5 h-12 items-center text-sm md:text-base font-bold"
          >
            {signedIn ? "Moje družbe →" : "Prijavi se"}
          </Link>
        </section>

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Nova izdaja vsak dan ob 5.00
        </p>
      </div>
      <EditorialFooter />
    </main>
  );
}
