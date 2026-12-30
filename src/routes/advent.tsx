import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Snow, useXmasLive } from "@/components/ChristmasLayer";
import { adventDay } from "@/lib/promo-config";
import {
  ADVENT_ROWS,
  adventPuzzleDate,
  adventGame,
  adventWeekday,
  markAdventOpened,
  readAdventOpened,
  readAdventSolved,
  startAdventPlay,
  setDebugDay,
} from "@/lib/advent";
import { STAR_PATH } from "@/components/AdventCard";

export const Route = createFileRoute("/advent")({
  head: () => ({
    meta: [
      { title: "Adventni koledar · Top5ob5" },
      {
        name: "description",
        content: "24 okraskov, vsako jutro ob 5:00 nova uganka od 1. do 24. decembra.",
      },
      { property: "og:title", content: "Adventni koledar · Top5ob5" },
      { property: "og:description", content: "Vsako jutro ob 5:00 se odpre en okrasek z uganko." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdventPage,
});

const CREAM = "#FBF6EE",
  GOLD = "#E9C46A";

function AdventPage() {
  const { live, today, debugDay } = useXmasLive();
  const navigate = useNavigate();
  const [opened, setOpened] = useState<number[]>([]);
  const [solved, setSolved] = useState<number[]>([]);
  const [door, setDoor] = useState<{ d: number; anim: boolean } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    setOpened(readAdventOpened());
    setSolved(readAdventSolved());
  }, []);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(t);
  }, [flash]);

  const debug = !!debugDay;
  const setDbgDay = (d: number) => {
    setDebugDay(d);
    window.dispatchEvent(new Event("t5:xday"));
  };
  const [celebrate, setCelebrate] = useState<{ d: number; miss: boolean } | null>(null);
  const [egg, setEgg] = useState(0);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = Number(p.get("celebrate"));
    if (c >= 1 && c <= 24) {
      setCelebrate({ d: c, miss: p.get("miss") === "1" });
      window.history.replaceState(null, "", "/advent");
      if (p.get("miss") !== "1") playChime();
      setTimeout(
        () =>
          document
            .getElementById(`okence-${c}`)
            ?.scrollIntoView({ block: "center", behavior: "smooth" }),
        150,
      );
    }
  }, []);
  const shake = () => {
    setEgg((n) => n + 1);
    playBells();
  };
  const refresh = () => {
    setOpened(readAdventOpened());
    setSolved(readAdventSolved());
  };
  const dbgSolved = (): string[] =>
    (localStorage.getItem("t5_advent_debug_solved") || "").split(",").filter(Boolean);
  const toggleSolved = (d: number) => {
    const s = new Set(dbgSolved());
    s.has(String(d)) ? s.delete(String(d)) : s.add(String(d));
    localStorage.setItem("t5_advent_debug_solved", [...s].join(","));
    refresh();
  };
  const resetDebug = () => {
    localStorage.removeItem("t5_advent_debug_solved");
    localStorage.removeItem("t5_advent");
    localStorage.removeItem("t5_advent_done");
    refresh();
  };
  const day = today ? adventDay(today) : 0;
  const count = solved.length;
  const pct = `${Math.round((count / 24) * 100)}%`;
  const label =
    day === 0
      ? "začne se 1. decembra"
      : day > 24
        ? "zaključen"
        : `${adventWeekday(day)}, ${day}. december`;

  const pick = (d: number) => {
    if (d > day) return setFlash(`Okence ${d} se odpre ${d}. decembra ob 5:00`);
    const first = !opened.includes(d);
    if (first) {
      markAdventOpened(d);
      setOpened(readAdventOpened());
    }
    setDoor({ d, anim: first });
  };
  const play = (d: number) => {
    const g = adventGame(d).key,
      date = adventPuzzleDate(d);
    startAdventPlay(d, g);
    if (g === "kraljice") navigate({ to: "/igra/kraljice", search: { d: date } });
    else if (g === "puscice") navigate({ to: "/igra/puscice", search: { d: date } });
    else if (g === "sudoku") navigate({ to: "/igra/sudoku", search: { d: date } });
    else navigate({ to: "/igra/$game", params: { game: g }, search: { d: date } });
  };

  return (
    <div
      className="relative min-h-dvh overflow-x-hidden"
      style={{ background: "#0F2219", color: CREAM }}
    >
      <Snow n={44} className="!fixed" />
      <div className="relative z-[1] mx-auto flex max-w-[420px] flex-col gap-[22px] px-[22px] pb-11 pt-[22px]">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[.12em]">
          <Link to="/">← Domov</Link>
        </div>
        <div className="flex flex-col gap-2 text-center">
          <div className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: GOLD }}>
            Advent 2026 · {label}
          </div>
          <h1 className="m-0 font-serif text-[34px] font-black leading-none tracking-[-.02em]">
            Adventni koledar
          </h1>
          <p className="text-sm leading-[1.45]" style={{ color: "rgba(251,246,238,.78)" }}>
            Vsako jutro ob 5:00 se odpre okence z ekstra uganko. Reši jo in okrasek na smreki
            zasije. Zamujena okenca lahko nadoknadiš.
          </p>
        </div>
        {debug && (
          <div className="rounded-[14px] p-3 text-xs" style={{ border: `1px dashed ${GOLD}` }}>
            <div className="mb-2 font-bold uppercase tracking-[.12em]" style={{ color: GOLD }}>
              Debug · simuliran dan {day}. december
            </div>
            <div className="grid grid-cols-8 gap-1">
              {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDbgDay(d)}
                  className="h-7 rounded font-bold tabular-nums"
                  style={{
                    background: d === day ? GOLD : "rgba(255,255,255,.1)",
                    color: d === day ? "#1E5B3E" : CREAM,
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="mt-2" style={{ color: "rgba(251,246,238,.75)" }}>
              Danes: {adventGame(day || 1).name} · uganka {adventPuzzleDate(day || 1)}
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => toggleSolved(day || 1)}
                className="rounded px-2 py-1 font-bold"
                style={{ background: CREAM, color: "#1A1A1A" }}
              >
                Preklopi »rešeno« za {day || 1}.
              </button>
              <button
                type="button"
                onClick={resetDebug}
                className="rounded px-2 py-1 font-bold"
                style={{ border: `1px solid ${CREAM}` }}
              >
                Ponastavi
              </button>
            </div>
          </div>
        )}
        {!live && !debug && (
          <p className="text-center text-sm" style={{ color: "rgba(251,246,238,.7)" }}>
            Božični način trenutno ni vklopljen.
          </p>
        )}

        <div className="relative mx-auto h-[480px] w-[340px]">
          <div
            key={egg}
            className={`absolute inset-0 ${egg ? "xm-shake" : ""}`}
            style={{ transformOrigin: "50% 100%" }}
          >
            {/* Ena simetrična krošnja: vrh na x=170, osnova 340 px; vrstice okenc ležijo znotraj nje. */}
            <svg viewBox="0 0 340 480" className="absolute inset-0 h-full w-full" aria-hidden>
              <path d="M170 40 L340 440 L0 440 Z" fill="#1E5B3E" />
              <path d="M170 40 L340 440 L170 440 Z" fill="#000" opacity=".12" />
              <rect x="152" y="440" width="36" height="34" rx="3" fill="#6B4A2E" />
            </svg>
            <button
              type="button"
              onClick={shake}
              aria-label="Zvezda na vrhu smreke"
              className={`absolute left-1/2 top-0 h-[52px] w-[52px] -translate-x-1/2 ${count >= 24 ? "xm-star-full" : ""}`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-full w-full"
                style={{ color: GOLD, filter: "drop-shadow(0 0 10px rgba(233,196,106,.75))" }}
              >
                <path d={STAR_PATH} fill="currentColor" />
              </svg>
            </button>
            {egg > 0 && (
              <>
                <Snow n={30} className="xm-egg-snow" />
                <div
                  key={`r${egg}`}
                  aria-hidden
                  className="xm-peek absolute bottom-[34px] text-[44px] leading-none"
                  style={{ [egg % 2 ? "left" : "right"]: -6 } as never}
                >
                  {EGGS[(day + egg) % EGGS.length]}
                </div>
              </>
            )}
            {ADVENT_ROWS.map((r, i) => (
              <div
                key={i}
                className="absolute inset-x-0 flex justify-center gap-2"
                style={{ top: 100 + i * 48 - 19 }}
              >
                {r.map((d) => {
                  const st = solved.includes(d),
                    isT = d === day,
                    fut = d > day,
                    miss = !st && d < day;
                  const boom = celebrate?.d === d && !celebrate.miss;
                  return (
                    <button
                      key={d}
                      id={`okence-${d}`}
                      type="button"
                      onClick={() => pick(d)}
                      aria-label={`Okence ${d}${fut ? ", kmalu" : st ? ", odprto" : isT ? ", danes" : ", zamujeno"}`}
                      className={`relative grid h-[38px] w-[38px] place-items-center rounded-full font-serif text-[15px] font-black tabular-nums active:scale-[.92] ${isT && !st ? "xm-today" : ""} ${boom ? "xm-lit" : ""} ${celebrate && st && !boom ? "xm-blink" : ""}`}
                      style={{
                        background:
                          isT && !st
                            ? GOLD
                            : st
                              ? lit(d)
                              : miss
                                ? "rgba(255,255,255,.12)"
                                : "rgba(15,34,25,.35)",
                        color:
                          isT && !st
                            ? "#1E5B3E"
                            : st
                              ? lit(d) === "#B3261E"
                                ? "#fff"
                                : "#1E5B3E"
                              : miss
                                ? "rgba(251,246,238,.55)"
                                : "rgba(251,246,238,.7)",
                        border: fut
                          ? "1.5px dashed rgba(251,246,238,.45)"
                          : isT
                            ? `2px solid ${CREAM}`
                            : "none",
                        boxShadow: st
                          ? `0 0 16px ${lit(d)}, inset -3px -3px 0 rgba(0,0,0,.18)`
                          : isT
                            ? "0 0 0 4px rgba(233,196,106,.3),0 0 22px rgba(233,196,106,.65)"
                            : "none",
                      }}
                    >
                      {d}
                      {boom &&
                        Array.from({ length: 12 }, (_, k) => (
                          <span
                            key={k}
                            aria-hidden
                            className="xm-spark absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
                            style={{
                              background: k % 2 ? GOLD : "#fff",
                              ["--a" as string]: `${k * 30}deg`,
                            }}
                          />
                        ))}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div
          className="flex flex-wrap justify-center gap-3.5 text-xs"
          style={{ color: "rgba(251,246,238,.8)" }}
        >
          <Legend bg={GOLD}>Danes</Legend>
          <Legend bg="#E25C4F">Rešeno</Legend>
          <Legend bg="rgba(255,255,255,.14)">Za nadoknaditi</Legend>
          <span className="flex items-center gap-1.5">
            <span
              className="h-3 w-3 rounded-full"
              style={{ border: "1.5px dashed rgba(251,246,238,.45)" }}
            />
            Kmalu
          </span>
        </div>

        <div
          className="flex items-center gap-3.5 rounded-[14px] p-4"
          style={{ border: "1px solid rgba(233,196,106,.5)" }}
        >
          <div
            className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full text-[22px]"
            style={{ border: `1.5px solid ${GOLD}`, color: GOLD }}
          >
            ★
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="text-[15px] font-bold">
              Značka Božična zvezda{count >= 24 ? " · osvojena!" : ""}
            </div>
            <div className="text-[13px]" style={{ color: "rgba(251,246,238,.75)" }}>
              Reši vseh 24 okenc. Prižganih {count} od 24.
            </div>
            <div
              className="h-1 overflow-hidden rounded-sm"
              style={{ background: "rgba(255,255,255,.14)" }}
            >
              <div className="h-full" style={{ width: pct, background: GOLD }} />
            </div>
          </div>
        </div>
      </div>

      {celebrate && (
        <>
          <div
            className="xm-pop fixed inset-0 z-[5]"
            style={{ background: "rgba(5,12,9,.45)" }}
            onClick={() => setCelebrate(null)}
          />
          <div
            role="dialog"
            aria-label="Čestitka"
            className="xm-pop fixed inset-x-0 bottom-6 z-[6] mx-auto w-[min(340px,calc(100%-32px))] rounded-2xl p-5 text-center"
            style={{
              background: CREAM,
              color: "#1A1A1A",
              boxShadow: `0 0 0 5px ${GOLD},0 24px 60px rgba(0,0,0,.5)`,
            }}
          >
            <div
              className="text-[11px] font-bold uppercase tracking-[.14em]"
              style={{ color: "#B3261E" }}
            >
              Okence {celebrate.d}
            </div>
            <div className="mt-1 font-serif text-[28px] font-black leading-tight">
              {celebrate.miss
                ? "Tokrat ni šlo"
                : count >= 24
                  ? "Smreka sije v celoti!"
                  : "Okrasek zasije!"}
            </div>
            <p className="mt-2 text-sm" style={{ color: "#444" }}>
              {celebrate.miss
                ? "Okence ostane odprto — poskusi znova, ko boš pripravljen."
                : count >= 24
                  ? "Prižgal si vseh 24 okraskov in osvojil Božično zvezdo."
                  : `Prižganih ${count} od 24 okraskov. Jutri ob 5:00 se odpre naslednje okence.`}
            </p>
            <button
              type="button"
              onClick={() => setCelebrate(null)}
              className="mt-4 h-12 w-full rounded-[10px] text-[15px] font-bold"
              style={{ background: "#1E5B3E", color: CREAM }}
            >
              Super
            </button>
          </div>
        </>
      )}

      {flash && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-6 z-10 mx-auto w-fit rounded-full px-4 py-2 text-sm font-bold"
          style={{ background: CREAM, color: "#1A1A1A" }}
        >
          {flash}
        </div>
      )}

      {door &&
        (() => {
          const g = adventGame(door.d);
          return (
            <>
              <div
                className="fixed inset-0 z-[3]"
                style={{ background: "rgba(5,12,9,.72)" }}
                onClick={() => setDoor(null)}
              />
              <div
                role="dialog"
                aria-label={`Okence ${door.d}`}
                className="fixed left-1/2 top-1/2 z-[4] w-[300px] -translate-x-1/2 -translate-y-1/2"
                style={{ perspective: 1000 }}
              >
                <div
                  className="relative flex min-h-[330px] flex-col gap-3 rounded-2xl px-[22px] pb-5 pt-6"
                  style={{
                    background: CREAM,
                    color: "#1A1A1A",
                    boxShadow: `0 0 0 6px ${GOLD},0 24px 60px rgba(0,0,0,.45)`,
                  }}
                >
                  <div
                    className="text-[11px] font-bold uppercase tracking-[.12em]"
                    style={{ color: "#6B6B6B" }}
                  >
                    Okence {door.d} · {adventWeekday(door.d)}, {door.d}. dec
                  </div>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <span className="h-3 w-3 rounded-full" style={{ background: g.color }} />
                    {g.name}
                  </div>
                  <div className="font-serif text-[28px] font-black leading-tight">
                    Ekstra uganka {door.d}. decembra
                  </div>
                  <p className="flex-1 text-sm leading-snug" style={{ color: "#444" }}>
                    {solved.includes(door.d) ? "To uganko si že rešil — okrasek sveti." : g.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => play(door.d)}
                    className="h-12 rounded-[10px] text-[15px] font-bold"
                    style={{ background: "#1E5B3E", color: CREAM }}
                  >
                    {solved.includes(door.d) ? "Poglej rešitev" : "Igraj"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoor(null)}
                    className="text-xs font-bold uppercase tracking-[.12em]"
                  >
                    Zapri
                  </button>
                  {door.anim && (
                    <div
                      className="xm-door pointer-events-none absolute inset-0 grid place-items-center rounded-2xl"
                      style={{
                        background: "#B3261E",
                        boxShadow: `inset 0 0 0 10px #9A1F18, inset 0 0 0 12px ${GOLD}`,
                      }}
                    >
                      <div
                        className="font-serif text-[96px] font-black leading-none"
                        style={{ color: GOLD }}
                      >
                        {door.d}
                      </div>
                      <div
                        className="absolute right-[22px] top-1/2 h-3 w-3 rounded-full"
                        style={{ background: GOLD }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          );
        })()}
    </div>
  );
}

function Legend({ bg, children }: { bg: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full" style={{ background: bg }} />
      {children}
    </span>
  );
}

const EGGS = ["🦌", "🎅", "⛄", "🧝", "🐧", "🎁", "🦉"];

function tone(notes: number[], step: number, type: OscillatorType, vol: number) {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC(),
      now = ctx.currentTime;
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = now + i * step;
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.85);
    });
    setTimeout(() => ctx.close().catch(() => {}), 3000);
  } catch {
    /* ignore */
  }
}
const playChime = () => tone([659.25, 783.99, 987.77, 1318.5, 1567.98], 0.12, "sine", 0.18);
const playBells = () => tone([1318.5, 1567.98, 1318.5, 1760, 1318.5], 0.07, "triangle", 0.1);

/** Prižgan okrasek: zelena igra na zeleni smreki se ne bi videla, zato svetla lučka. */
const lit = (d: number) => {
  const c = adventGame(d).color;
  return c === "#1E5B3E" ? "#F4EBD0" : c === "#B8892B" ? "#E9C46A" : c;
};
