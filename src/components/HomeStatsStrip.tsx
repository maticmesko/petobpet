import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/time";
import { getStreakState } from "@/lib/streak.functions";
import { readStreakMirror } from "@/lib/streak-client";

export function HomeStatsStrip({
  playerId,
  ms,
  points,
}: {
  playerId: string;
  ms: number | null;
  points: number;
}) {
  const [activeDays, setActiveDays] = useState(() => readStreakMirror()?.current ?? 0);

  useEffect(() => {
    if (!playerId) return;
    getStreakState({ data: { playerId } })
      .then((state) => setActiveDays(state.current))
      .catch(() => {});
  }, [playerId]);

  const cappedDays = Math.min(7, activeDays);

  return (
    <section className="border-t-2 border-foreground" aria-label="Današnji pregled">
      <div className="grid grid-cols-2 border-b border-border">
        <div className="min-w-0 py-3 pr-4">
          <p className="eyebrow text-muted-foreground">Nova izdaja čez</p>
          <p className="mt-1 font-serif text-[28px] font-black leading-none tabular-nums">
            {ms === null ? "--:--:--" : formatCountdown(ms)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">Danes {points.toLocaleString("sl-SI")} točk</p>
        </div>
        <div className="min-w-0 border-l border-border py-3 pl-4">
          <p className="eyebrow text-muted-foreground">Aktivnih dni</p>
          <p className="mt-1 font-serif text-[28px] font-black leading-none tabular-nums">
            {cappedDays}<span className="font-normal text-muted-foreground">/7</span>
          </p>
          <div className="mt-2 flex gap-1.5" aria-label={`${cappedDays} od 7 aktivnih dni`}>
            {Array.from({ length: 7 }).map((_, i) => (
              <span key={i} className={`size-2 rounded-full border border-foreground ${i < cappedDays ? "bg-foreground" : "bg-transparent"}`} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}