import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBundle, getDayStats, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate, formatDateSlovenian, puzzleNumber } from "@/lib/time";
import { dailyGames, bonusGames } from "@/lib/game-config";
import { GameCard } from "@/components/GameCard";
import { CountdownTimer } from "@/components/CountdownTimer";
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
  const date = getPuzzleDate();

  useEffect(() => {
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    ensurePlayer({ data: { playerId: rec.id } }).catch(() => {});
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const sub = supabase.auth.onAuthStateChange((_, s) => setSignedIn(!!s));
    return () => sub.data.subscription.unsubscribe();
  }, []);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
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

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-5 pt-6">
        {/* Top utility bar */}
        <div className="flex items-center justify-between eyebrow text-muted-foreground">
          <span>{formatDateSlovenian(date)}</span>
          <Link to={signedIn ? "/druzbe" : "/prijava"} className="hover:text-foreground">
            {signedIn ? "Moje družbe" : "Družbe"}
          </Link>
        </div>

        {/* Masthead */}
        <header className="mt-3 border-t border-b border-foreground py-4 text-center">
          <h1 className="font-serif text-5xl font-black tracking-tight leading-[0.95]">
            Top5<span className="italic font-normal">ob</span>5
          </h1>
          <p className="mt-2 eyebrow text-muted-foreground">
            Uganka №{puzzleNumber(date)}
          </p>
          {editorName && (
            <p className="mt-2 font-serif italic text-sm text-muted-foreground">
              Danes pripravil: <span className="text-foreground not-italic">{editorName}</span>
            </p>
          )}
        </header>

        {/* Meta strip */}
        <div className="mt-8 text-center">
          <div className="eyebrow text-muted-foreground">Naslednja izdaja</div>
          <div className="mt-2">
            <CountdownTimer />
          </div>
        </div>

        {/* Section header */}
        <div className="mt-8 flex items-baseline justify-between border-b border-foreground pb-2">
          <h2 className="eyebrow">Današnje uganke</h2>
          <span className="eyebrow text-muted-foreground">5 iger</span>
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
          <p className="mt-2 font-serif text-xl leading-tight">
            Premagaj sodelavca za sosednjo mizo.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ustvari zasebno družbo in tekmuj s prijatelji, družino ali ekipo.
          </p>
          <Link
            to={signedIn ? "/druzbe" : "/prijava"}
            className="mt-4 inline-flex rounded-full bg-foreground text-background px-5 py-2.5 text-sm font-bold"
          >
            {signedIn ? "Moje družbe →" : "Prijava z Googlom"}
          </Link>
        </section>

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Nova izdaja vsak dan ob 5.00
        </p>
      </div>
    </main>
  );
}
