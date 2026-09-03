import { useEffect, useMemo, useState } from "react";
import { buildPulseStats } from "@/lib/community-pulse";

const ACTIVE_DAYS_KEY = "t5:activeDays";

function ljubljanaHour(): number {
  const s = new Intl.DateTimeFormat("sl-SI", {
    timeZone: "Europe/Ljubljana",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  return parseInt(s, 10) % 24;
}

/** Beleži dneve, ko je igralec kaj rešil (samo lokalno, za osebni pas). */
function trackActiveDay(date: string, solved: number): number {
  try {
    const raw = localStorage.getItem(ACTIVE_DAYS_KEY);
    let days: string[] = raw ? JSON.parse(raw) : [];
    if (solved > 0 && !days.includes(date)) days = [...days, date];
    const cutoff = new Date(`${date}T00:00:00Z`);
    cutoff.setUTCDate(cutoff.getUTCDate() - 6);
    const iso = cutoff.toISOString().slice(0, 10);
    days = days.filter((d) => d >= iso).slice(-14);
    localStorage.setItem(ACTIVE_DAYS_KEY, JSON.stringify(days));
    return days.length;
  } catch {
    return solved > 0 ? 1 : 0;
  }
}

/**
 * Rotirajoč pas statistik pod odštevanjem. Številke so simulirane in se
 * spreminjajo na uro; skupina statistik se zamenja vsakih 5 sekund.
 */
export function CommunityPulse({
  date,
  solvedToday,
  totalToday,
}: {
  date: string;
  solvedToday: number;
  totalToday: number;
}) {
  const [hour, setHour] = useState<number | null>(null);
  const [activeDays7, setActiveDays7] = useState(0);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setHour(ljubljanaHour());
    setActiveDays7(trackActiveDay(date, solvedToday));
    const t = setInterval(() => setHour(ljubljanaHour()), 60_000);
    return () => clearInterval(t);
  }, [date, solvedToday]);

  const sets = useMemo(
    () =>
      hour === null
        ? []
        : buildPulseStats({ date, hour, solvedToday, totalToday, activeDays7 }),
    [date, hour, solvedToday, totalToday, activeDays7],
  );

  useEffect(() => {
    if (sets.length < 2) return;
    const t = setInterval(() => setIdx((v) => (v + 1) % sets.length), 5000);
    return () => clearInterval(t);
  }, [sets.length]);

  if (hour === null || sets.length === 0) return null;
  const stats = sets[idx % sets.length];

  return (
    <section
      className="border-b border-border py-4"
      aria-label="Utrip skupnosti"
      aria-live="polite"
    >
      <div key={idx} className="grid grid-cols-3 gap-3 animate-fade-in">
        {stats.map((s) => (
          <div key={s.label} className="text-center min-w-0">
            <div className="eyebrow text-[10px] text-muted-foreground truncate">{s.label}</div>
            <div className="mt-1 font-serif text-xl md:text-2xl font-black tabular-nums leading-none">
              {s.value}
            </div>
            {s.note && (
              <div className="mt-1 text-[11px] leading-tight text-muted-foreground">{s.note}</div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {sets.map((_, i) => (
          <span
            key={i}
            className={`h-1 w-4 rounded-full transition-colors ${
              i === idx % sets.length ? "bg-foreground" : "bg-border"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
