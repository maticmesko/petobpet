import { useEffect, useMemo, useState } from "react";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { formatDateSlovenianGenitiveUpper } from "@/lib/time";

interface Props {
  oldNumber: number;
  newNumber: number;
  newDate: string;
  /** Ko je true, so novi podatki naložení in reveal se lahko začne. */
  ready?: boolean;
  onDone: () => void;
}

function prefersReduced() {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/* --- Časovnica (ms) --- */
const T_NUMBER = 400; // DNEVNA IZDAJA + stara številka + črtice
const T_BLACK = 1100; // popolnoma temen kader
const T_ROLL = 1250; // menjava številke
const T_FLASH = 1850; // flash črtic + datum
const T_REVEAL = 3400; // začetek razkritja
const T_END = 4600;

type Phase = "dim" | "number" | "black" | "roll" | "flash" | "reveal" | "done";

export function FiveAmMoment({ oldNumber, newNumber, newDate, ready = true, onDone }: Props) {
  const reduced = useMemo(prefersReduced, []);
  const [phase, setPhase] = useState<Phase>("dim");
  const [revealPct, setRevealPct] = useState(0);
  const [armed, setArmed] = useState(false);

  // Počakaj, da uvodni splash izgine — sicer sekvenca teče skrita.
  useEffect(() => {
    if (typeof document === "undefined") return;
    let raf = 0;
    const attempt = () => {
      if (document.querySelector("[data-splash]")) {
        raf = requestAnimationFrame(attempt);
        return;
      }
      setArmed(true);
    };
    raf = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!armed) return;
    if (reduced) {
      const a = setTimeout(() => setPhase("flash"), 30);
      const b = setTimeout(() => setPhase("done"), 1200);
      const c = setTimeout(onDone, 1600);
      return () => {
        clearTimeout(a);
        clearTimeout(b);
        clearTimeout(c);
      };
    }
    const timers = [
      setTimeout(() => setPhase("number"), T_NUMBER),
      setTimeout(() => setPhase("black"), T_BLACK),
      setTimeout(() => setPhase("roll"), T_ROLL),
      setTimeout(() => setPhase("flash"), T_FLASH),
      setTimeout(() => setPhase("reveal"), T_REVEAL),
      setTimeout(() => setPhase("done"), T_END),
      setTimeout(onDone, T_END + 260),
    ];
    return () => timers.forEach(clearTimeout);
  }, [armed, reduced, onDone]);

  // Vertikalni reveal — tanka črta potuje od vrha navzdol.
  useEffect(() => {
    if (phase !== "reveal" || reduced) return;
    let raf = 0;
    const start = performance.now();
    const DUR = 1000;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / DUR);
      // ease-in-out
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      setRevealPct(eased * 100);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, reduced]);

  const dark = phase !== "done" || !ready;
  const showContent = phase === "number" || phase === "roll" || phase === "flash" || phase === "reveal";
  const barsLit = phase === "flash" || phase === "reveal";

  const overlayOpacity = phase === "done" ? 0 : 1;

  return (
    <div
      aria-hidden
      data-fiveam
      className="fixed inset-0 z-[120]"
      style={{ pointerEvents: dark ? "auto" : "none" }}
    >
      {/* Temni sloj — med revealom ga režemo od zgoraj navzdol */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "#11110F",
          opacity: phase === "dim" ? 0.92 : overlayOpacity,
          transition:
            phase === "done" ? "opacity 260ms ease-out" : "opacity 400ms cubic-bezier(.4,0,.2,1)",
          clipPath: phase === "reveal" ? `inset(${revealPct}% 0 0 0)` : undefined,
        }}
      />

      {/* Tanka svetla črta, ki "odpira" novo stran */}
      {phase === "reveal" && (
        <div
          className="absolute left-0 right-0"
          style={{
            top: `${revealPct}%`,
            height: "1px",
            backgroundColor: "rgba(252,251,248,0.85)",
            boxShadow: "0 0 12px rgba(252,251,248,0.45)",
          }}
        />
      )}

      {/* Kompozicija */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{
          color: "#FCFBF8",
          opacity: showContent ? 1 : 0,
          transition: "opacity 220ms ease-out",
          clipPath: phase === "reveal" ? `inset(${revealPct}% 0 0 0)` : undefined,
        }}
      >
        <div
          style={{
            fontSize: "10px",
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            opacity: 0.65,
          }}
        >
          Dnevna izdaja
        </div>

        {/* Menjava številke */}
        <div className="relative mt-3 h-[1.05em] w-full font-serif font-black leading-none tracking-[-0.03em] text-[4.5rem] md:text-[6rem]">
          <span
            className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
            style={{
              opacity: phase === "number" ? 1 : 0,
              transform: phase === "number" ? "translateY(0)" : "translateY(-8px)",
              transition: "opacity 420ms ease-out, transform 420ms cubic-bezier(.2,.7,.2,1)",
            }}
          >
            ŠT. {oldNumber}
          </span>
          <span
            className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
            style={{
              opacity: phase === "roll" || phase === "flash" || phase === "reveal" ? 1 : 0,
              transform:
                phase === "roll" || phase === "flash" || phase === "reveal"
                  ? "translateY(0)"
                  : "translateY(8px)",
              transition: "opacity 520ms ease-out, transform 520ms cubic-bezier(.2,.7,.2,1)",
            }}
          >
            ŠT. {newNumber}
          </span>
        </div>

        {/* Pet barvnih črtic */}
        <div className="mt-6 flex items-center" style={{ gap: "10px" }}>
          {DAILY_GAME_KEYS.map((key, i) => (
            <span
              key={key}
              style={{
                width: "28px",
                height: "4px",
                borderRadius: "2px",
                backgroundColor: `var(--${key})`,
                opacity: barsLit ? 0.85 : phase === "number" ? 1 : 0.35,
                transform: barsLit ? "scaleX(1)" : "scaleX(0.85)",
                transition: `opacity 260ms ease-out ${barsLit ? 0 : i * 90}ms, transform 260ms ease-out ${
                  barsLit ? 0 : i * 90
                }ms`,
                animation:
                  phase === "number" && !reduced
                    ? `fiveam-pulse 620ms ease-in-out ${i * 90}ms 1`
                    : barsLit && !reduced
                      ? `fiveam-flash 520ms ease-out 0ms 1`
                      : undefined,
              }}
            />
          ))}
        </div>

        {/* Datum + oznaka */}
        <div
          className="mt-6 flex flex-col items-center gap-2"
          style={{
            opacity: barsLit ? 1 : 0,
            transform: barsLit ? "translateY(0)" : "translateY(6px)",
            transition: "opacity 380ms ease-out, transform 380ms ease-out",
          }}
        >
          <span
            style={{
              fontSize: "10px",
              letterSpacing: "0.28em",
              textTransform: "uppercase",
              opacity: 0.9,
            }}
          >
            Nova izdaja
          </span>
          <span
            style={{
              fontSize: "11px",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              opacity: 0.6,
            }}
          >
            {formatDateSlovenianGenitiveUpper(newDate)}
          </span>
        </div>
      </div>

      <style>{`
        @keyframes fiveam-pulse { 0% { opacity: .25; transform: scaleX(.8); } 55% { opacity: 1; transform: scaleX(1); } 100% { opacity: 1; transform: scaleX(1); } }
        @keyframes fiveam-flash { 0% { opacity: .5; } 45% { opacity: 1; } 100% { opacity: .75; } }
      `}</style>
    </div>
  );
}
