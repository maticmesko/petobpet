import { useEffect, useMemo, useState } from "react";
import { buildPulseStats, type PulseStat } from "@/lib/community-pulse";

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

/* ---------- razčlenitev vrednosti v infografično obliko ---------- */

type Shape =
  | { kind: "percent"; pct: number; text: string }
  | { kind: "fraction"; a: number; b: number; text: string }
  | { kind: "count"; n: number; text: string }
  | { kind: "text"; text: string };

function parseStat(v: string): Shape {
  const pct = v.match(/^(\d+)\s*%$/);
  if (pct) return { kind: "percent", pct: Number(pct[1]), text: v };
  const fr = v.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fr) return { kind: "fraction", a: Number(fr[1]), b: Number(fr[2]), text: v };
  const num = v.replace(/[^\d]/g, "");
  if (num && /^[\d.\s\u00a0]+$/.test(v.trim())) return { kind: "count", n: Number(num), text: v };
  return { kind: "text", text: v };
}

/** Odštevalno animiran števec (ease-out). */
function useCountUp(target: number, run: boolean, ms = 900) {
  const [n, setN] = useState(run ? 0 : target);
  useEffect(() => {
    if (!run) {
      setN(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return n;
}

function Ring({ pct }: { pct: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const n = useCountUp(pct, true, 900);
  return (
    <div className="relative mx-auto h-28 w-28">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--color-border)" strokeWidth="7" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, pct) / 100)}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-serif text-2xl font-black tabular-nums leading-none">{n} %</span>
      </div>
    </div>
  );
}

function Dots({ a, b }: { a: number; b: number }) {
  const total = Math.max(1, Math.min(24, b));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-1.5" aria-hidden>
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`t5-pulse-dot h-4 w-4 rounded-full border-2 border-foreground ${
              i < a ? "bg-foreground" : "bg-transparent"
            }`}
            style={{ animationDelay: `${i * 70}ms` }}
          />
        ))}
      </div>
      <span className="font-serif text-2xl font-black tabular-nums leading-none">
        {a}<span className="text-muted-foreground">/{b}</span>
      </span>
    </div>
  );
}

function Bars({ n, text }: { n: number; text: string }) {
  const shown = useCountUp(n, true, 900);
  // Stolpci ponazarjajo dnevno krivuljo — zadnji je "zdaj".
  const heights = [22, 34, 30, 46, 58, 52, 72, 88];
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex h-16 items-end gap-1.5" aria-hidden>
        {heights.map((h, i) => (
          <span
            key={i}
            className="t5-pulse-bar w-3 bg-foreground/25 last:bg-foreground"
            style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
      <span className="font-serif text-4xl font-black tabular-nums leading-none">
        {text.includes("≈") ? text : shown.toLocaleString("sl-SI")}
      </span>
    </div>
  );
}

function Badge({ text }: { text: string }) {
  return (
    <div className="mx-auto inline-flex items-center gap-2 border-2 border-foreground px-4 py-2">
      <span className="h-2.5 w-2.5 rounded-full bg-foreground" aria-hidden />
      <span className="font-serif text-2xl font-black leading-none">{text}</span>
    </div>
  );
}

function FactGraphic({ stat }: { stat: PulseStat }) {
  const shape = useMemo(() => parseStat(stat.value), [stat.value]);
  if (shape.kind === "percent") return <Ring pct={shape.pct} />;
  if (shape.kind === "fraction") return <Dots a={shape.a} b={shape.b} />;
  if (shape.kind === "count") return <Bars n={shape.n} text={shape.text} />;
  return <Badge text={shape.text} />;
}

/**
 * Rotirajoč pas statistik pod odštevanjem. Vsak fanfakt se predstavi
 * samostojno (3 sekunde), infografično in animirano.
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
      className="border-b border-border py-6"
      aria-label="Utrip skupnosti"
      aria-live="polite"
    >
      <style>{`
        @keyframes t5PulseIn {
          0% { opacity: 0; transform: translateY(10px) scale(0.97); filter: blur(6px); }
          100% { opacity: 1; transform: none; filter: blur(0); }
        }
        @keyframes t5PulseBar {
          0% { transform: scaleY(0); opacity: 0; }
          100% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes t5PulseDot {
          0% { transform: scale(0.2); opacity: 0; }
          70% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes t5PulseRule {
          0% { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        .t5-pulse-in { animation: t5PulseIn 460ms cubic-bezier(.22,1,.36,1) both; }
        .t5-pulse-bar { animation: t5PulseBar 520ms cubic-bezier(.22,1,.36,1) both; transform-origin: bottom; }
        .t5-pulse-dot { animation: t5PulseDot 380ms cubic-bezier(.22,1,.36,1) both; }
        .t5-pulse-rule { animation: t5PulseRule 2900ms linear both; transform-origin: left; }
        @media (prefers-reduced-motion: reduce) {
          .t5-pulse-in, .t5-pulse-bar, .t5-pulse-dot, .t5-pulse-rule { animation: none; }
        }
      `}</style>

      <div key={i} className="t5-pulse-in px-2 text-center">
        <div className="eyebrow text-[10px] text-muted-foreground">{fact.label}</div>
        <div className="mt-3 flex justify-center">
          <FactGraphic stat={fact} />
        </div>
        {fact.note && (
          <div className="mt-3 text-[12px] leading-tight text-muted-foreground">{fact.note}</div>
        )}
      </div>

      <div className="mx-auto mt-4 h-[2px] w-24 overflow-hidden bg-border" aria-hidden>
        <div key={`r-${i}`} className="t5-pulse-rule h-full w-full bg-foreground" />
      </div>
    </section>
  );
}
