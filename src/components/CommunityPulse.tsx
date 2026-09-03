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
 * Rotirajoč pas statistik pod odštevanjem. Vsak fanfakt se predstavi
 * samostojno (3 sekunde), z animiranim vstopom in izstopom.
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

  const facts = useMemo(
    () =>
      hour === null
        ? []
        : buildPulseStats({ date, hour, solvedToday, totalToday, activeDays7 }).flat(),
    [date, hour, solvedToday, totalToday, activeDays7],
  );

  useEffect(() => {
    if (facts.length < 2) return;
    const t = setInterval(() => setIdx((v) => (v + 1) % facts.length), 3000);
    return () => clearInterval(t);
  }, [facts.length]);

  if (hour === null || facts.length === 0) return null;
  const i = idx % facts.length;
  const fact = facts[i];

  return (
    <section
      className="border-b border-border py-5"
      aria-label="Utrip skupnosti"
      aria-live="polite"
    >
      <style>{`
        @keyframes t5PulseIn {
          0% { opacity: 0; transform: translateY(10px) scale(0.97); filter: blur(6px); }
          100% { opacity: 1; transform: none; filter: blur(0); }
        }
        @keyframes t5PulseValue {
          0% { opacity: 0; transform: translateY(14px) scale(0.9); letter-spacing: 0.12em; }
          55% { opacity: 1; transform: translateY(0) scale(1.06); letter-spacing: 0; }
          100% { transform: scale(1); }
        }
        @keyframes t5PulseRule {
          0% { transform: scaleX(0); opacity: 0; }
          100% { transform: scaleX(1); opacity: 1; }
        }
        .t5-pulse-in { animation: t5PulseIn 460ms cubic-bezier(.22,1,.36,1) both; }
        .t5-pulse-value { animation: t5PulseValue 700ms cubic-bezier(.22,1,.36,1) 60ms both; }
        .t5-pulse-rule { animation: t5PulseRule 2900ms linear both; transform-origin: left; }
        @media (prefers-reduced-motion: reduce) {
          .t5-pulse-in, .t5-pulse-value, .t5-pulse-rule { animation: none; }
        }
      `}</style>

      <div key={i} className="t5-pulse-in text-center px-2">
        <div className="eyebrow text-[10px] text-muted-foreground">{fact.label}</div>
        <div className="t5-pulse-value mt-1 font-serif text-4xl md:text-5xl font-black tabular-nums leading-none">
          {fact.value}
        </div>
        {fact.note && (
          <div className="mt-2 text-[12px] leading-tight text-muted-foreground">{fact.note}</div>
        )}
      </div>

      <div className="mt-4 mx-auto h-[2px] w-24 overflow-hidden bg-border" aria-hidden>
        <div key={`r-${i}`} className="t5-pulse-rule h-full w-full bg-foreground" />
      </div>
    </section>
  );
}
