import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBundle, getDayStats, getStreak, ensurePlayer } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate, formatDateSlovenian, puzzleNumber } from "@/lib/time";
import { GAMES, type GameKey } from "@/lib/game-config";
import { GameCard } from "@/components/GameCard";
import { StreakBadge } from "@/components/StreakBadge";
import { CountdownTimer } from "@/components/CountdownTimer";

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
      <div className="mx-auto max-w-md px-4 pt-6">
        <header className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {formatDateSlovenian(date)}
            </div>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
              Top<span className="text-primary">5</span> ob 5
            </h1>
            <div className="text-xs text-muted-foreground mt-0.5">Uganka #{puzzleNumber(date)}</div>
          </div>
          <Link
            to="/statistika"
            className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent"
          >
            📊 Statistika
          </Link>
        </header>

        <div className="mt-4 rounded-2xl bg-gradient-to-br from-primary to-indigo-500 p-5 text-primary-foreground">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest opacity-80">
                Naslednja uganka
              </div>
              <div className="mt-1 text-3xl font-extrabold tabular">
                <CountdownTimer />
              </div>
            </div>
            <div className="text-4xl">🌅</div>
          </div>
          <p className="mt-2 text-xs opacity-90">Vsak dan ob 5.00 nov komplet — enak za vse.</p>
        </div>

        {streak.data && <StreakBadge current={streak.data.current} freezesLeft={streak.data.freezesLeft} />}

        <section className="mt-6 space-y-3">
          <h2 className="text-lg font-extrabold">Današnjih pet</h2>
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

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Igre so brezplačne. Napredek se shrani lokalno v brskalniku.
        </p>
      </div>
    </main>
  );
}
