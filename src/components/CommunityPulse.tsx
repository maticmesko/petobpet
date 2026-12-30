import { useEffect, useMemo, useState } from "react";
import { buildPulseFacts, formatMmSs, type PulseFact } from "@/lib/community-pulse";
import { GAMES } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";

const ACTIVE_DAYS_KEY = "t5:activeDays";

function ljubljanaClock(): { hour: number; minute: number } {
  const s = new Intl.DateTimeFormat("sl-SI", {
    timeZone: "Europe/Ljubljana",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
  const [h, m] = s.split(":").map((v) => parseInt(v, 10));
  return { hour: (h || 0) % 24, minute: m || 0 };
}

/** Beleži dneve, ko je igralec kaj rešil (samo lokalno, za osebne fanfakte). */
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

/** Animiran števec (ease-out). */
function useCountUp(target: number, ms = 800) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

/** Enotna velikost glavne vrednosti — enaka kot odštevalnik. */
const BIG = "font-serif font-black tracking-tight leading-none text-4xl md:text-5xl tabular-nums";

/** Uredniški merilnik: hairline s tanko oznako in tremi zarezami. */
function Meter({ pct, accent = "var(--color-foreground)" }: { pct: number; accent?: string }) {
  const w = useCountUp(Math.min(100, Math.max(0, pct)));
  return (
    <div className="mt-4 w-full max-w-[240px]">
      <div className="relative h-[3px] w-full bg-border">
        <div className="h-full" style={{ width: `${w}%`, backgroundColor: accent }} />
        <span
          aria-hidden
          className="absolute -top-[5px] h-[13px] w-[2px]"
          style={{ left: `calc(${w}% - 1px)`, backgroundColor: accent }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
        <span>0</span>
        <span>50</span>
        <span>100 %</span>
      </div>
    </div>
  );
}

function PercentFact({ fact }: { fact: Extract<PulseFact, { kind: "percent" }> }) {
  const n = useCountUp(fact.pct);
  return (
    <>
      <div className={BIG}>
        {Math.round(n)}
        <span className="text-2xl md:text-3xl font-normal italic"> %</span>
      </div>
      <Meter pct={fact.pct} />
    </>
  );
}

function DurationFact({ fact }: { fact: Extract<PulseFact, { kind: "duration" }> }) {
  const s = useCountUp(fact.seconds);
  // Lestvica 0–20 min za občuten kontekst.
  const pct = Math.min(100, (fact.seconds / 1200) * 100);
  const w = useCountUp(pct);
  return (
    <>
      <div className={BIG}>{formatMmSs(s)}</div>
      <div className="mt-4 w-full max-w-[240px]">
        <div className="relative h-[3px] w-full bg-border">
          <div className="h-full bg-foreground" style={{ width: `${w}%` }} />
          {[0, 25, 50, 75, 100].map((t) => (
            <span
              key={t}
              aria-hidden
              className="absolute top-[-3px] h-[9px] w-[1px] bg-border"
              style={{ left: `${t}%` }}
            />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
          <span>0:00</span>
          <span>10:00</span>
          <span>20:00</span>
        </div>
      </div>
    </>
  );
}

function RatioFact({ fact }: { fact: Extract<PulseFact, { kind: "ratio" }> }) {
  const total = Math.max(1, Math.min(12, fact.b));
  return (
    <>
      <div className={BIG}>
        {fact.a}
        <span className="text-muted-foreground font-normal">/{fact.b}</span>
      </div>
      <div className="mt-4 flex justify-center gap-2" aria-hidden>
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`t5-pulse-dot h-[10px] w-[10px] rounded-full border border-foreground ${
              i < fact.a ? "bg-foreground" : "bg-transparent"
            }`}
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
    </>
  );
}

function ClockFact({ fact }: { fact: Extract<PulseFact, { kind: "clock" }> }) {
  // 24 tankih stolpcev — poudarjeni so tisti v priljubljenem razponu.
  const heights = [
    8, 6, 5, 5, 5, 10, 18, 26, 34, 38, 42, 46, 52, 50, 54, 58, 64, 70, 78, 86, 100, 96, 74, 40,
  ];
  return (
    <>
      <div className={BIG}>
        {fact.from}
        <span className="font-normal">–</span>
        {fact.to}
        <span className="text-2xl md:text-3xl font-normal italic"> h</span>
      </div>
      <div
        className="mt-4 flex h-12 w-full max-w-[260px] items-end justify-center gap-[3px]"
        aria-hidden
      >
        {heights.map((h, i) => (
          <span
            key={i}
            className={`t5-pulse-bar w-[6px] ${
              i >= fact.from && i <= fact.to ? "bg-foreground" : "bg-foreground/20"
            }`}
            style={{ height: `${h}%`, animationDelay: `${i * 22}ms` }}
          />
        ))}
      </div>
    </>
  );
}

function GameFact({ fact }: { fact: Extract<PulseFact, { kind: "game" }> }) {
  const meta = GAMES.find((g) => g.key === fact.game);
  if (!meta) return null;
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      <span
        aria-hidden
        className="h-12 w-[3px] rounded-sm"
        style={{ backgroundColor: `var(--${meta.color})` }}
      />
      <GameIcon game={meta.key} size={44} className="text-foreground" />
      <div className="text-left">
        <div className="font-serif text-3xl md:text-4xl font-black tracking-tight leading-none">
          {meta.name}
        </div>
        <div className="mt-1.5 text-[11px] leading-tight text-muted-foreground">
          {meta.shortHow}
        </div>
      </div>
    </div>
  );
}

function FactGraphic({ fact }: { fact: PulseFact }) {
  if (fact.kind === "percent") return <PercentFact fact={fact} />;
  if (fact.kind === "duration") return <DurationFact fact={fact} />;
  if (fact.kind === "ratio") return <RatioFact fact={fact} />;
  if (fact.kind === "clock") return <ClockFact fact={fact} />;
  return <GameFact fact={fact} />;
}

/**
 * Rotirajoč pas fanfaktov pod odštevanjem. Vsak fanfakt se predstavi
 * samostojno (3 sekunde) v fiksni višini, da postavitev ne skače.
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
  const [clock, setClock] = useState<{ hour: number; minute: number } | null>(null);
  const [activeDays7, setActiveDays7] = useState(0);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setClock(ljubljanaClock());
    setActiveDays7(trackActiveDay(date, solvedToday));
    // Podatki se osvežujejo vsako minuto; vrednosti rastejo v 10-minutnih korakih.
    const t = setInterval(() => setClock(ljubljanaClock()), 60_000);
    return () => clearInterval(t);
  }, [date, solvedToday]);

  const facts = useMemo(
    () =>
      clock === null
        ? []
        : buildPulseFacts({
            date,
            hour: clock.hour,
            minute: clock.minute,
            solvedToday,
            totalToday,
            activeDays7,
          }),
    [date, clock, solvedToday, totalToday, activeDays7],
  );

  useEffect(() => {
    if (facts.length < 2) return;
    const t = setInterval(() => setIdx((v) => (v + 1) % facts.length), 3000);
    return () => clearInterval(t);
  }, [facts.length]);

  if (clock === null || facts.length === 0) return null;

  const i = idx % facts.length;
  const fact = facts[i];

  return (
    <section
      className="border-b border-border py-5"
      aria-label="Utrip skupnosti"
      aria-live="polite"
    >
      <div className="grid h-[210px] place-items-center overflow-hidden px-2">
        <div key={i} className="t5-pulse-in flex w-full flex-col items-center text-center">
          <div className="eyebrow text-[10px] text-muted-foreground">{fact.label}</div>
          <div className="mt-3 flex w-full flex-col items-center">
            <FactGraphic fact={fact} />
          </div>
          {fact.note && fact.kind !== "game" && (
            <div className="mt-3 text-[12px] leading-tight text-muted-foreground">{fact.note}</div>
          )}
          {fact.note && fact.kind === "game" && (
            <div className="mt-3 eyebrow text-[10px] text-muted-foreground">{fact.note}</div>
          )}
        </div>
      </div>

      <div className="mx-auto mt-1 h-[2px] w-24 overflow-hidden bg-border" aria-hidden>
        <div key={`r-${i}`} className="t5-pulse-rule h-full w-full bg-foreground" />
      </div>
    </section>
  );
}
