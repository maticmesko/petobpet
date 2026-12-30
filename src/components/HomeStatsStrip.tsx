import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { formatCountdown, getPuzzleDate } from "@/lib/time";
import { getStreakHistory } from "@/lib/streak.functions";
import { getPlayerStats } from "@/lib/stats.functions";

export function HomeStatsStrip({
  playerId,
  ms,
  points,
}: {
  playerId: string;
  ms: number | null;
  points: number;
}) {
  const history = useQuery({
    queryKey: ["streak-history", playerId],
    queryFn: () => getStreakHistory({ data: { playerId } }),
    enabled: !!playerId,
  });
  const stats = useQuery({
    queryKey: ["player-stats", playerId],
    queryFn: () => getPlayerStats({ data: { playerId } }),
    enabled: !!playerId,
    staleTime: 5 * 60 * 1000,
  });
  const today = getPuzzleDate();
  const end = Date.parse(`${today}T00:00:00Z`);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(end - (6 - i) * 86400000).toISOString().slice(0, 10),
  );
  const active = new Set(history.data?.days ?? []);
  const activeDays = days.filter((day) => active.has(day)).length;
  const fasterPct = stats.data?.fasterPct;

  return (
    <section className="border-t border-border" aria-label="Današnji pregled">
      <div className="grid grid-cols-2">
        <div className="min-w-0 py-3.5 pr-3.5">
          <p className="eyebrow text-muted-foreground">Nova izdaja čez</p>
          <p className="mt-1.5 font-serif text-[28px] font-black leading-none tabular-nums">
            {ms === null ? "--:--:--" : formatCountdown(ms)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Danes {points.toLocaleString("sl-SI")} točk
          </p>
        </div>
        <div className="min-w-0 border-l border-border py-3.5 pl-3.5">
          <p className="eyebrow text-muted-foreground">Aktivnih dni</p>
          <p className="mt-1.5 font-serif text-[28px] font-black leading-none tabular-nums">
            {history.data ? activeDays : "–"}
            <span className="font-normal text-muted-foreground">/7</span>
          </p>
          <div className="mt-[9px] flex gap-[5px]" aria-label="Zadnjih sedem izdaj">
            {days.map((day) => (
              <span
                key={day}
                title={`${day}${active.has(day) ? " · igrano" : ""}`}
                className={`size-[9px] rounded-full border-[1.5px] border-foreground ${active.has(day) ? "bg-foreground" : "bg-transparent"}`}
              />
            ))}
          </div>
        </div>
      </div>
      {fasterPct != null && (
        <Link
          to="/statistika"
          className="flex items-center gap-3 border-y border-border py-3 text-xs"
        >
          <div className="h-1 flex-1 overflow-hidden rounded-[2px] bg-muted" aria-hidden>
            <div className="h-full bg-foreground" style={{ width: `${fasterPct}%` }} />
          </div>
          <span>
            Hitrejši od <strong>{fasterPct} %</strong> igralcev ›
          </span>
        </Link>
      )}
    </section>
  );
}
