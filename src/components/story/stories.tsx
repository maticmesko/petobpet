import { useEffect, useMemo, useRef, useState } from "react";
import audio from "@/assets/furelise.mp3.asset.json";

/**
 * Mini "skoraj rešene" učne uganke za vodeno predstavitev (Kako igrati).
 * Vse rešijo z ENIM klikom kamorkoli po igralni površini.
 * Ločeni podatki — nikoli ne vplivajo na prave igre, čas, točke ali niz.
 */

function Rule({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-center text-[13px] leading-snug text-muted-foreground">{children}</p>
  );
}

/* ─────────────────────────── Povezave ─────────────────────────── */

const SOLVED_GROUPS = [
  { label: "BARVE", words: ["RDEČA", "MODRA", "ZELENA", "RUMENA"] },
  { label: "REKE", words: ["SAVA", "DRAVA", "SOČA", "MURA"] },
  { label: "GLASBILA", words: ["KITARA", "KLAVIR", "VIOLINA", "BOBNI"] },
];

export function PovezaveStory({
  color,
  solved,
  onSolve,
}: {
  color: string;
  solved: boolean;
  onSolve: () => void;
}) {
  return (
    <StoryBoard onAct={onSolve} solved={solved}>
      <Rule>Poišči štiri besede, ki sodijo skupaj.</Rule>
      <div className="mt-4 space-y-1.5">
        {SOLVED_GROUPS.map((g) => (
          <div
            key={g.label}
            className="rounded-[var(--r-cell)] px-3 py-2 text-center"
            style={{ backgroundColor: "var(--muted)" }}
          >
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {g.label}
            </div>
            <div className="mt-0.5 text-[11px] font-bold tracking-wide text-foreground">
              {g.words.join(" · ")}
            </div>
          </div>
        ))}

        {solved ? (
          <div
            className="animate-scale-in rounded-[var(--r-cell)] px-3 py-2 text-center text-white"
            style={{ backgroundColor: color }}
          >
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-90">MESECI</div>
            <div className="mt-0.5 text-[11px] font-bold tracking-wide">
              APRIL · MAJ · JUNIJ · JULIJ
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {(["APRIL", "MAJ", "JUNIJ", "JULIJ"] as const).map((w) => {
              const on = w !== "APRIL";
              return (
                <div
                  key={w}
                  className={`grid h-14 place-items-center text-[10px] font-bold tracking-wide sm:text-[11px] ${
                    on ? "" : "animate-pulse"
                  }`}
                  style={{
                    backgroundColor: on ? color : "var(--card)",
                    color: on ? "white" : "var(--foreground)",
                    border: `1.5px solid ${color}`,
                    borderRadius: "var(--r-cell)",
                  }}
                >
                  {w}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </StoryBoard>
  );
}

/* ─────────────────────────── Časovnica ─────────────────────────── */

const TIMELINE = [
  { title: "Prvi človek na Luni", year: 1969 },
  { title: "Prvi SMS", year: 1992 },
  { title: "Predstavitev prvega iPhona", year: 2007 },
];

export function CasovnicaStory({
  color,
  solved,
  onSolve,
}: {
  color: string;
  solved: boolean;
  onSolve: () => void;
}) {
  return (
    <StoryBoard onAct={onSolve} solved={solved}>
      <Rule>Razporedi dogodke od najstarejšega do najnovejšega.</Rule>
      <div className="mt-4 space-y-2">
        {TIMELINE.map((e, i) => {
          const pending = i === TIMELINE.length - 1 && !solved;
          return (
            <div
              key={e.title}
              className={`flex items-center justify-between gap-3 px-3 py-3 ${
                pending ? "animate-pulse" : solved && i === TIMELINE.length - 1 ? "animate-scale-in" : ""
              }`}
              style={{
                borderRadius: "var(--r-cell)",
                border: pending ? `1.5px dashed ${color}` : `1.5px solid ${color}`,
                backgroundColor: pending ? "var(--card)" : `var(--${"muted"})`,
                opacity: pending ? 0.75 : 1,
              }}
            >
              <span className="font-serif text-[15px] font-bold leading-tight">{e.title}</span>
              <span
                className="shrink-0 text-[12px] font-bold tabular-nums"
                style={{ color: pending ? "var(--muted-foreground)" : color }}
              >
                {pending ? "— — — —" : e.year}
              </span>
            </div>
          );
        })}
      </div>
    </StoryBoard>
  );
}

/* ─────────────────────────── Vijuga ─────────────────────────── */

const VGRID = ["S", "O", "N", "K", "E", "C", "R", "O", "G"];
const KROG = [3, 6, 7, 8];
const SONCE = [0, 1, 2, 5, 4];

export function VijugaStory({
  color,
  solved,
  onSolve,
}: {
  color: string;
  solved: boolean;
  onSolve: () => void;
}) {
  const CELL = 66, GAP = 5, STEP = CELL + GAP;
  const BOARD = 3 * CELL + 2 * GAP;
  const center = (c: number): [number, number] => [
    (c % 3) * STEP + CELL / 2,
    Math.floor(c / 3) * STEP + CELL / 2,
  ];
  const partial = SONCE.slice(0, solved ? 5 : 4);
  const line = (cells: number[]) => cells.map((c) => center(c).join(",")).join(" ");

  return (
    <StoryBoard onAct={onSolve} solved={solved}>
      <Rule>Poveži sosednje črke v besede in porabi vso mrežo.</Rule>
      <div className="mt-4 flex justify-center">
        <div className="relative" style={{ width: BOARD, height: BOARD }}>
          <svg width={BOARD} height={BOARD} className="pointer-events-none absolute inset-0">
            <polyline
              points={line(KROG)}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth={CELL * 0.44}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.25}
            />
            <polyline
              points={line(partial)}
              fill="none"
              stroke={color}
              strokeWidth={CELL * 0.44}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.4}
              style={{ transition: "all 260ms ease" }}
            />
          </svg>
          {VGRID.map((ch, i) => {
            const inKrog = KROG.includes(i);
            const inSonce = partial.includes(i);
            const target = i === 4 && !solved;
            return (
              <div
                key={i}
                className={`absolute grid place-items-center font-extrabold ${target ? "animate-pulse" : ""}`}
                style={{
                  left: (i % 3) * STEP,
                  top: Math.floor(i / 3) * STEP,
                  width: CELL,
                  height: CELL,
                  fontSize: CELL * 0.4,
                  borderRadius: "var(--r-cell)",
                  border: `1.5px solid ${inSonce || target ? color : "var(--border)"}`,
                  background: inSonce ? "var(--card)" : inKrog ? "var(--muted)" : "var(--card)",
                  color: "var(--foreground)",
                }}
              >
                {ch}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 text-center text-sm font-extrabold tracking-widest" style={{ color }}>
        {solved ? "KROG ✓ · SONCE ✓" : "KROG ✓ · SONC_"}
      </div>
    </StoryBoard>
  );
}

/* ─────────────────────────── Odmev ─────────────────────────── */

export function OdmevStory({
  color,
  solved,
  onSolve,
}: {
  color: string;
  solved: boolean;
  onSolve: () => void;
}) {
  const elRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = new Audio(audio.url);
    el.preload = "auto";
    elRef.current = el;
    void el.play().catch(() => {});
    const stop = window.setTimeout(() => el.pause(), 6000);
    return () => {
      window.clearTimeout(stop);
      el.pause();
      elRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (solved) elRef.current?.pause();
  }, [solved]);

  const bars = useMemo(
    () => Array.from({ length: 24 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7)) * 0.75),
    [],
  );

  return (
    <StoryBoard onAct={onSolve} solved={solved}>
      <Rule>Prepoznaj skladbo po kratkem odlomku.</Rule>
      <div
        className="mt-4 flex h-28 items-center justify-center gap-1 px-2"
        style={{ borderRadius: "var(--r-card)", backgroundColor: "var(--muted)" }}
        aria-hidden
      >
        {bars.map((h, i) => (
          <span
            key={i}
            className={solved ? "" : "animate-pulse"}
            style={{
              width: 4,
              height: `${h * 100}%`,
              borderRadius: 2,
              backgroundColor: color,
              opacity: solved ? 0.35 : 0.85,
              animationDelay: `${i * 60}ms`,
            }}
          />
        ))}
      </div>
      <div
        className={`mt-3 px-3 py-3 text-center ${solved ? "animate-scale-in text-white" : "animate-pulse"}`}
        style={{
          borderRadius: "var(--r-cell)",
          border: `1.5px solid ${color}`,
          backgroundColor: solved ? color : "var(--card)",
        }}
      >
        <div className="text-sm font-bold">Za Elizo</div>
        <div className={`text-xs ${solved ? "opacity-90" : "text-muted-foreground"}`}>
          Ludwig van Beethoven
        </div>
      </div>
    </StoryBoard>
  );
}

/* ─────────────────────────── Planinka ─────────────────────────── */

const PPATH = [0, 1, 2, 5, 4, 3, 6, 7, 8];
const PMARKS: Record<number, number> = { 0: 1, 4: 2, 8: 3 };

export function PlaninkaStory({
  color,
  solved,
  onSolve,
}: {
  color: string;
  solved: boolean;
  onSolve: () => void;
}) {
  const CELL = 66, GAP = 5, STEP = CELL + GAP;
  const BOARD = 3 * CELL + 2 * GAP;
  const center = (c: number): [number, number] => [
    (c % 3) * STEP + CELL / 2,
    Math.floor(c / 3) * STEP + CELL / 2,
  ];
  const drawn = PPATH.slice(0, solved ? 9 : 8);

  return (
    <StoryBoard onAct={onSolve} solved={solved}>
      <Rule>Poveži markacije po vrsti in obišči vsa polja.</Rule>
      <div className="mt-4 flex justify-center">
        <div
          className="relative"
          style={{ width: BOARD, height: BOARD, borderRadius: "var(--r-card)" }}
        >
          <svg width={BOARD} height={BOARD} className="pointer-events-none absolute inset-0">
            <polyline
              points={drawn.map((c) => center(c).join(",")).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={CELL * 0.34}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.45}
              style={{ transition: "all 260ms ease" }}
            />
          </svg>
          {Array.from({ length: 9 }, (_, i) => {
            const mark = PMARKS[i];
            const target = i === 8 && !solved;
            return (
              <div
                key={i}
                className={`absolute grid place-items-center ${target ? "animate-pulse" : ""}`}
                style={{
                  left: (i % 3) * STEP,
                  top: Math.floor(i / 3) * STEP,
                  width: CELL,
                  height: CELL,
                  borderRadius: "var(--r-cell)",
                  border: `1.5px solid ${target ? color : "var(--border)"}`,
                  background: "var(--card)",
                }}
              >
                {mark && (
                  <span
                    className="grid h-8 w-8 place-items-center rounded-full text-sm font-black text-white"
                    style={{ backgroundColor: color }}
                  >
                    {mark}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </StoryBoard>
  );
}

/* ─────────────────────────── skupna igralna površina ─────────────────────────── */

function StoryBoard({
  onAct,
  solved,
  children,
}: {
  onAct: () => void;
  solved: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label="Naredi zadnjo potezo"
      onClick={() => {
        if (!solved) onAct();
      }}
      className="w-full cursor-pointer select-none"
    >
      {children}
    </div>
  );
}

/** Kratek uvodni napis vsake učne igre. */
export function useOnce(fn: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    fn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export const _unusedState = useState;
