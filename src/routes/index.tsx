import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBundle, getDayStats, getStreak, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate, formatDateSlovenian, puzzleNumber } from "@/lib/time";
import { GAMES } from "@/lib/game-config";
import { GameCard } from "@/components/GameCard";
import { StreakBadge } from "@/components/StreakBadge";
import { CountdownTimer } from "@/components/CountdownTimer";
import logoIcon from "@/assets/logo-icon.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Top5 ob 5 — pet dnevnih miselnih ugank" },
      {
        name: "description",
        content:
          "Pet miselnih ugank v slovenščini, novih vsak dan ob 5. uri zjutraj. Enake za vse igralce.",
      },
      { property: "og:title", content: "Top5 ob 5 — pet dnevnih miselnih ugank" },
      { property: "og:description", content: "Pet miselnih ugank v slovenščini, novih vsak dan ob 5. uri zjutraj. Enake za vse igralce." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [playerId, setPlayerId] = useState<string>("");
  const date = getPuzzleDate();

  useEffect(() => {
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    ensurePlayer({ data: { playerId: rec.id } }).catch(() => {});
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
  const streak = useQuery({
    queryKey: ["streak", playerId],
    queryFn: () => getStreak({ data: { playerId } }),
    enabled: Boolean(playerId),
  });

  const plays = new Map<string, { solved: boolean; duration_ms: number | null; penalty_ms: number }>();
  if (bundle.data && bundle.data.ready) {
    for (const p of bundle.data.plays) {
      plays.set(p.game, { solved: p.solved, duration_ms: p.duration_ms, penalty_ms: p.penalty_ms });
    }
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-5 pt-6">
        {/* Top utility bar */}
        <div className="flex items-center justify-between eyebrow text-muted-foreground">
          <span>{formatDateSlovenian(date)}</span>
          <Link to="/statistika" className="hover:text-foreground">
            Statistika
          </Link>
        </div>

        {/* Masthead */}
        <header className="mt-3 border-t border-b border-foreground py-4 text-center">
          <h1 className="font-serif text-5xl font-black tracking-tight leading-[0.95]">
            Top5<span className="italic font-normal">ob</span>5
          </h1>
          <p className="mt-2 eyebrow text-muted-foreground">
            Pet miselnih ugank · Uganka №{puzzleNumber(date)}
          </p>
        </header>

        {/* Meta strip */}
        <div className="mt-4 flex items-baseline justify-between text-xs">
          <div>
            <div className="eyebrow text-muted-foreground">Naslednja izdaja</div>
            <div className="mt-0.5 font-sans font-semibold tabular">
              <CountdownTimer />
            </div>
          </div>
          {streak.data && streak.data.current > 0 && (
            <div className="text-right">
              <div className="eyebrow text-muted-foreground">Serija</div>
              <div className="mt-0.5 font-sans font-semibold tabular">{streak.data.current} dni</div>
            </div>
          )}
        </div>

        {streak.data && <StreakBadge current={streak.data.current} freezesLeft={streak.data.freezesLeft} />}

        {/* Section header */}
        <div className="mt-8 flex items-baseline justify-between border-b border-foreground pb-2">
          <h2 className="eyebrow">Današnje uganke</h2>
          <span className="eyebrow text-muted-foreground">5 iger</span>
        </div>

        <section className="divide-y divide-border">
          {GAMES.map((game) => {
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
                playersToday={gameStats?.solved ?? 0}
              />
            );
          })}
        </section>

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Nova izdaja vsak dan ob 5.00
        </p>
      </div>
    </main>
  );
}
