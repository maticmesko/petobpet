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
  const [activeDays, setActiveDays] = useState(0);

  useEffect(() => {
    setActiveDays(readStreakMirror()?.current ?? 0);
    if (!playerId) return;
    getStreakState({ data: { playerId } })
      .then((state) => setActiveDays(state.current))
      .catch(() => {});
  }, [playerId]);

  return (
    <section className="border-y border-foreground" aria-label="Današnji pregled">
      <div className="grid grid-cols-2">
        <div className="min-w-0 py-4 pr-4">
          <p className="eyebrow text-muted-foreground">Nova izdaja čez</p>
          <p className="mt-1.5 font-serif text-[30px] font-black leading-none tabular-nums">
            {ms === null ? "--:--:--" : formatCountdown(ms)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">Danes {points.toLocaleString("sl-SI")} točk</p>
        </div>
        <div className="min-w-0 border-l border-border py-4 pl-4">
          <p className="eyebrow text-muted-foreground">Trenutni niz</p>
          <p className="mt-1.5 font-serif text-[30px] font-black leading-none tabular-nums">
            {activeDays}<span className="ml-1 font-normal text-muted-foreground">dni</span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">dejansko zaporedje</p>
        </div>
      </div>
    </section>
  );
}