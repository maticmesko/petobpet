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
      <div className="mx-auto max-w-md px-4 pt-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoIcon} alt="" className="h-16 w-16 select-none animate-scale-in" />
            <h1 className="text-2xl font-black tracking-tight leading-none">
              Top5<span className="text-muted-foreground/70">ob</span>5
            </h1>
          </div>
          <Link
            to="/statistika"
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            Statistika
          </Link>
        </header>

        <div className="mt-5 flex items-baseline justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              {formatDateSlovenian(date)}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">Uganka #{puzzleNumber(date)}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Nova ob 5.00
            </div>
            <div className="mt-0.5 text-sm font-extrabold tabular">
              <CountdownTimer />
            </div>
          </div>
        </div>

        {streak.data && <StreakBadge current={streak.data.current} freezesLeft={streak.data.freezesLeft} />}

        <section className="mt-6 space-y-2.5">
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

        <p className="mt-8 text-center text-[11px] text-muted-foreground">
          Igre so brezplačne. Napredek se shrani lokalno.
        </p>
      </div>
    </main>
  );
}
