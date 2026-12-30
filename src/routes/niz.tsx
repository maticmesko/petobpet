import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { getStreakHistory, getStreakState } from "@/lib/streak.functions";
import { writeStreakMirror } from "@/lib/streak-client";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate } from "@/lib/time";
import { StreakFlame } from "@/components/StreakFlame";
import { EditorialFooter } from "@/components/EditorialFooter";

export const Route = createFileRoute("/niz")({
  head: () => ({
    meta: [
      { title: "Moj niz — Top5ob5" },
      {
        name: "description",
        content: "Tvoj dnevni niz v Top5ob5: koledar igranja, zamrznitve in medalje.",
      },
      { property: "og:title", content: "Moj niz — Top5ob5" },
      {
        property: "og:description",
        content: "Koledar igranja, zamrznitve in medalje tvojega dnevnega niza.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StreakPage,
});

/** Pravila premorov v bazi: največ 2 shranjena. */
const MAX_FREEZES = 2;
const MEDALS: Array<[number, string, string]> = [
  [3, "Zagon", "#B5793F"],
  [7, "Teden", "#7E8C9C"],
  [14, "Dva tedna", "#4F8A6B"],
  [30, "Mesec", "#C99A2E"],
  [50, "Petdeset", "#C2532E"],
  [100, "Stotica", "#6B4FB5"],
  [200, "Dvesto", "#2F6FA8"],
  [365, "Leto", "var(--foreground)"],
];
const MONTHS = [
  "Januar",
  "Februar",
  "Marec",
  "April",
  "Maj",
  "Junij",
  "Julij",
  "Avgust",
  "September",
  "Oktober",
  "November",
  "December",
];
const DOWS = ["P", "T", "S", "Č", "P", "S", "N"];

function dni(n: number) {
  const a = n % 100;
  if (a === 1) return "dan";
  if (a === 2) return "dneva";
  if (a === 3 || a === 4) return "dnevi";
  return "dni";
}
const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function StreakPage() {
  const [playerId, setPlayerId] = useState("");
  useEffect(() => setPlayerId(getOrCreatePlayer().id), []);
  const today = getPuzzleDate();
  const [ty, tm] = today.split("-").map(Number);
  const [view, setView] = useState({ y: ty, m: tm - 1 });

  const state = useQuery({
    queryKey: ["streak-state", playerId],
    queryFn: async () => {
      const r = await getStreakState({ data: { playerId } });
      writeStreakMirror({
        current: r.current,
        longest: r.longest,
        pauses: r.pauses,
        totalActiveDays: r.totalActiveDays,
        edition: r.lastEdition,
      });
      return r;
    },
    enabled: !!playerId,
  });
  const hist = useQuery({
    queryKey: ["streak-history", playerId],
    queryFn: () => getStreakHistory({ data: { playerId } }),
    enabled: !!playerId,
  });

  const s = state.data;
  const current = s?.current ?? 0;
  const longest = Math.max(s?.longest ?? 0, current);
  const played = useMemo(() => new Set(hist.data?.days ?? []), [hist.data]);
  const frozen = useMemo(() => new Set(hist.data?.frozen ?? []), [hist.data]);
  const next = MEDALS.find(([n]) => n > current) ?? null;
  const prevN = [...MEDALS].reverse().find(([n]) => n <= current)?.[0] ?? 0;

  let line = "Odigraj današnjo uganko in prižgi svoj prvi plamen.";
  if (s) {
    if (s.qualifiedToday) {
      line = next
        ? `Danes si že igral. Do medalje ${next[1]} še ${next[0] - current} ${dni(next[0] - current)}.`
        : "Danes si že igral. Vse medalje niza so tvoje.";
    } else if (current > 0) {
      line =
        next && next[0] === current + 1
          ? `Današnja peterka te čaka. Ko jo zaigraš, imaš ${current + 1} ${dni(current + 1)} in medaljo ${next[1]}.`
          : `Današnja peterka te čaka. Ko jo zaigraš, imaš ${current + 1} ${dni(current + 1)}.`;
    }
  }

  // Koledar izbranega meseca (teden se začne s ponedeljkom).
  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const daysIn = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: daysIn }, (_, i) => iso(view.y, view.m, i + 1));
  const monthCount = cells.filter((d) => played.has(d)).length;
  const canNext = view.y < ty || (view.y === ty && view.m < tm - 1);
  const firstPlayed = hist.data?.days[0];
  const canPrev = !!firstPlayed && iso(view.y, view.m, 1) > firstPlayed.slice(0, 8) + "01";
  const shift = (d: number) =>
    setView((v) => {
      const m = v.m + d;
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });

  const freezes = Math.min(MAX_FREEZES, s?.pauses ?? 0);
  const specials = [
    {
      num: "P",
      name: "Povratnik",
      color: "#B5793F",
      count: hist.data?.comebacks ?? 0,
      sub: "vrnitev",
    },
    {
      num: "✱",
      name: "Ledena",
      color: "var(--ice)",
      count: hist.data?.freezesUsed ?? 0,
      sub: "zamrznitev",
    },
  ];
  const earned =
    MEDALS.filter(([n]) => longest >= n).length + specials.filter((x) => x.count > 0).length;
  const progress = next ? Math.max(0, Math.min(1, (current - prevN) / (next[0] - prevN))) : 1;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-[420px] flex-col gap-[30px] px-[22px] pb-12 pt-[22px] md:max-w-[560px]">
        <div className="flex justify-between text-[11px] font-bold uppercase tracking-[0.12em]">
          <Link to="/">← Domov</Link>
          <span className="flex gap-4">
            <Link to="/opomniki" className="text-muted-foreground">
              Opomniki
            </Link>
            <Link to="/statistika" className="text-muted-foreground">
              Statistika ›
            </Link>
          </span>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Moj niz
          </div>
          <StreakFlame value={current} size={130} className="mt-3.5" />
          <div className="mt-1.5 text-[13px] font-bold uppercase tracking-[0.12em]">
            {current === 1 ? "dan" : "dni"} zapored
          </div>
          <p className="mt-2.5 max-w-[300px] text-[15px] leading-[1.45]">{line}</p>
        </div>

        <div className="grid grid-cols-2 border-b border-t border-b-border border-t-foreground">
          <div className="border-r border-border py-4 pr-3.5">
            <div className="font-serif text-4xl font-black leading-none tabular-nums">
              {longest}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">najdaljši niz, ostane v zbirki</div>
          </div>
          <div className="py-4 pl-4">
            <div className="font-serif text-4xl font-black leading-none tabular-nums">
              {s?.totalActiveDays ?? 0}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">dni igranja skupaj</div>
          </div>
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between border-b border-foreground pb-2.5">
            <div className="flex items-baseline gap-3">
              <button
                aria-label="Prejšnji mesec"
                disabled={!canPrev}
                onClick={() => shift(-1)}
                className="text-lg font-bold disabled:opacity-25"
              >
                ‹
              </button>
              <h2 className="font-serif text-[22px] font-black leading-none">
                {MONTHS[view.m]}
                {view.y !== ty && ` ${view.y}`}
              </h2>
              <button
                aria-label="Naslednji mesec"
                disabled={!canNext}
                onClick={() => shift(1)}
                className="text-lg font-bold disabled:opacity-25"
              >
                ›
              </button>
            </div>
            <span className="text-xs text-muted-foreground">
              {monthCount} {dni(monthCount)}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-x-1 gap-y-1.5 text-center">
            {DOWS.map((d, i) => (
              <div key={i} className="text-[11px] font-bold text-muted-foreground">
                {d}
              </div>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <div key={`l${i}`} />
            ))}
            {cells.map((d, i) => {
              const ok = played.has(d);
              const fz = !ok && frozen.has(d);
              const isToday = d === today;
              return (
                <div key={d} className="flex justify-center">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold tabular-nums ${ok ? "text-white" : d > today ? "text-muted-foreground/40" : "text-muted-foreground"}`}
                    style={{
                      background: ok ? "var(--flame)" : "transparent",
                      border:
                        isToday && !ok
                          ? "2px dashed var(--foreground)"
                          : fz
                            ? "2px solid var(--ice)"
                            : "none",
                      color: isToday && !ok ? "var(--foreground)" : undefined,
                    }}
                  >
                    {i + 1}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--flame)" }} />
              igrano
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full border-2"
                style={{ borderColor: "var(--ice)" }}
              />
              zamrznitev
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-foreground" />
              danes
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between border-b border-foreground pb-2.5">
            <h2 className="font-serif text-[22px] font-black leading-none">Zamrznitve</h2>
            <span className="text-xs text-muted-foreground">
              {freezes} od {MAX_FREEZES}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: MAX_FREEZES }, (_, i) => {
              const on = i < freezes;
              return (
                <div
                  key={i}
                  className="flex h-14 items-center justify-center rounded-xl text-xl font-bold"
                  style={{
                    border: on ? "2px solid var(--ice)" : "2px dashed var(--border)",
                    background: on
                      ? "color-mix(in oklab, var(--ice) 18%, transparent)"
                      : "transparent",
                    color: on ? "var(--ice)" : "var(--border)",
                  }}
                >
                  ✱
                </div>
              );
            })}
          </div>
          <p className="text-sm leading-[1.45] text-muted-foreground">
            Po vsakih petih dneh igranja dobiš zamrznitev, shraniš lahko dve. Če kakšen dan
            izpustiš, se porabi sama in niz ostane.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between border-b border-foreground pb-2.5">
            <h2 className="font-serif text-[22px] font-black leading-none">Medalje</h2>
            <span className="text-xs text-muted-foreground">
              {earned} od {MEDALS.length + specials.length}
            </span>
          </div>
          {next && (
            <div className="flex items-center justify-between gap-4 rounded-xl bg-muted px-4 py-3">
              <div className="flex-1">
                <div className="text-sm font-bold">Naslednja: {next[1]}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${progress * 100}%`, background: "var(--flame)" }}
                  />
                </div>
              </div>
              <span className="text-xs font-bold text-muted-foreground">
                še {next[0] - current} {dni(next[0] - current)}
              </span>
            </div>
          )}
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {MEDALS.map(([n, name, c]) => (
              <Medal
                key={n}
                num={String(n)}
                name={name}
                color={c}
                on={longest >= n}
                sub={longest >= n ? "osvojeno" : `${n} dni`}
              />
            ))}
          </div>
          <div className="mt-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Posebne
          </div>
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {specials.map((m) => (
              <Medal
                key={m.name}
                num={m.num}
                name={m.name}
                color={m.color}
                on={m.count > 0}
                sub={m.count > 0 ? `×${m.count}` : m.sub}
              />
            ))}
          </div>
        </section>
      </div>
      <EditorialFooter />
    </main>
  );
}

function Medal({
  num,
  name,
  color,
  on,
  sub,
}: {
  num: string;
  name: string;
  color: string;
  on: boolean;
  sub: string;
}) {
  return (
    <div
      className="flex flex-col items-center gap-1 text-center"
      style={{ opacity: on ? 1 : 0.45 }}
    >
      <div
        className="flex h-14 w-14 items-center justify-center rounded-full font-serif text-lg font-black tabular-nums"
        style={{
          border: on ? `3px solid ${color}` : "2px dashed var(--border)",
          background: on ? `color-mix(in oklab, ${color} 14%, transparent)` : "transparent",
          color: on ? color : "var(--muted-foreground)",
        }}
      >
        {num}
      </div>
      <div className="text-xs font-bold leading-tight">{name}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}
