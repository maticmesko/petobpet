import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getPuzzleDate, formatDuration } from "@/lib/time";
import { getOrCreatePlayer } from "@/lib/player";
import { getStreak, getDayStats } from "@/lib/games.functions";

export const Route = createFileRoute("/statistika")({
  head: () => ({
    meta: [
      { title: "Statistika — Top5 ob 5" },
      { name: "description", content: "Tvoj napredek in dnevne statistike." },
      { property: "og:title", content: "Statistika — Top5 ob 5" },
      { property: "og:description", content: "Tvoj napredek pri dnevnih ugankah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StatsPage,
});

function StatsPage() {
  const [playerId, setPlayerId] = useState("");
  const date = getPuzzleDate();
  useEffect(() => {
    setPlayerId(getOrCreatePlayer().id);
  }, []);

  const streak = useQuery({
    queryKey: ["streak", playerId],
    queryFn: () => getStreak({ data: { playerId } }),
    enabled: Boolean(playerId),
  });
  const stats = useQuery({
    queryKey: ["day-stats", date],
    queryFn: () => getDayStats({ data: { date } }),
  });

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-4 pt-6">
        <Link to="/" className="text-xs text-muted-foreground">← Nazaj</Link>
        <h1 className="mt-3 text-2xl font-extrabold">Tvoja statistika</h1>

        <section className="mt-4 grid grid-cols-3 gap-2">
          <Card label="Trenutni niz" value={String(streak.data?.current ?? 0)} suffix="dni" />
          <Card label="Najdaljši niz" value={String(streak.data?.longest ?? 0)} suffix="dni" />
          <Card label="Zamrznitve" value={String(streak.data?.freezesLeft ?? 0)} suffix="🧊" />
        </section>

        <section className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Danes v skupnosti</h2>
          <div className="mt-2 space-y-2">
            {["povezave","casovnica","vijuga","flux","planinka"].map((g) => (
              <div key={g} className="flex items-center justify-between rounded-xl bg-card border border-border p-3">
                <span className="text-sm font-bold capitalize">{g}</span>
                <span className="text-xs text-muted-foreground">
                  <b className="text-foreground">{stats.data?.[g]?.solved ?? 0}</b> rešitev / {stats.data?.[g]?.total ?? 0} poskusov
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function Card({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <div className="rounded-2xl bg-card border border-border p-4">
      <div className="text-2xl font-extrabold tabular">{value}<span className="ml-1 text-xs font-semibold text-muted-foreground">{suffix}</span></div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}
