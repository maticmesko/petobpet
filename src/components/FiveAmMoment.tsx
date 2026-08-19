import { useEffect, useMemo, useRef, useState } from "react";
import { DAILY_GAME_KEYS, dailyGames } from "@/lib/game-config";
import { formatDateSlovenianGenitiveUpper } from "@/lib/time";

interface Props {
  oldNumber: number;
  newNumber: number;
  newDate: string;
  /** Epoch ms trenutka 05:00:00 (prehoda izdaje). */
  boundaryAt: number;
  /** Ko je true, so novi podatki naloženi in minimizacija se lahko začne. */
  ready?: boolean;
  /** Sproži se točno ob prehodu (invalidacija podatkov, reset napredka). */
  onSwap?: () => void;
  onDone: () => void;
}

function prefersReduced() {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/** 05:00:00 + delta → HH:MM:SS (delta v ms je lahko negativna). */
function clockLabel(deltaMs: number) {
  const total = 5 * 3600 + Math.floor(deltaMs / 1000);
  const s = ((total % 86400) + 86400) % 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

const HOLD_MS = 5000; // ura teče do 05:00:05
const MINIMIZE_MS = 900;

type Phase = "pre" | "swap" | "hold" | "minimize" | "done";

export function FiveAmMoment({
  oldNumber,
  newNumber,
  newDate,
  boundaryAt,
  ready = true,
  onSwap,
  onDone,
}: Props) {
  const reduced = useMemo(prefersReduced, []);
  const [phase, setPhase] = useState<Phase>("pre");
  const [delta, setDelta] = useState(() => Date.now() - boundaryAt);
  const [armed, setArmed] = useState(false);
  const [bgIdx, setBgIdx] = useState(0);
  const [shrink, setShrink] = useState<{ x: number; y: number; scale: number } | null>(null);
  const clockRef = useRef<HTMLDivElement | null>(null);
  const swappedRef = useRef(false);
  const doneRef = useRef(false);

  const games = useMemo(() => dailyGames(), []);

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

  // Zamegli in potemni domačo stran, dokler je moment aktiven.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.setAttribute("data-fiveam-active", "1");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.removeAttribute("data-fiveam-active");
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Glavna zanka — realni čas, ne fiksni zamiki.
  useEffect(() => {
    if (!armed) return;
    let raf = 0;
    const step = () => {
      const d = Date.now() - boundaryAt;
      setDelta(d);

      if (d >= 0 && !swappedRef.current) {
        swappedRef.current = true;
        onSwap?.();
      }

      if (d < 0) setPhase("pre");
      else if (d < 1200) setPhase("swap");
      else if (d < HOLD_MS || !ready) setPhase("hold");
      else if (!doneRef.current) setPhase("minimize");

      if (!doneRef.current) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [armed, boundaryAt, onSwap, ready]);

  // Rotacija zamegljenih naslovov iger v ozadju.
  useEffect(() => {
    if (reduced || phase === "minimize" || phase === "done") return;
    const id = setInterval(() => setBgIdx((v) => (v + 1) % games.length), 1100);
    return () => clearInterval(id);
  }, [reduced, phase, games.length]);

  // Minimizacija: ura se skrči v naslov izdaje v glavi strani.
  useEffect(() => {
    if (phase !== "minimize" || doneRef.current) return;
    doneRef.current = true;
    // Blur se razblini vzporedno z minimizacijo.
    document.body.removeAttribute("data-fiveam-active");
    const clock = clockRef.current;
    const target = document.querySelector("[data-edition-title]") as HTMLElement | null;
    if (clock && target && !reduced) {
      const a = clock.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      setShrink({
        x: b.left + b.width / 2 - (a.left + a.width / 2),
        y: b.top + b.height / 2 - (a.top + a.height / 2),
        scale: Math.max(0.08, Math.min(1, b.height / Math.max(1, a.height))),
      });
    }
    const t = setTimeout(
      () => {
        setPhase("done");
        onDone();
      },
      reduced ? 260 : MINIMIZE_MS,
    );
    return () => clearTimeout(t);
  }, [phase, reduced, onDone]);

  const showNew = delta >= 0;
  const flash = delta >= 0 && delta < 1100;
  const leaving = phase === "minimize" || phase === "done";
  const near = delta > -3200; // zadnje sekunde: ura zasije

  return (
    <div
      aria-hidden
      data-fiveam
      className="fixed inset-0 z-[120] overflow-hidden"
      style={{ pointerEvents: leaving ? "none" : "auto" }}
    >
      {/* Topla skoraj črna podlaga */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "#11110F",
          opacity: leaving ? 0 : armed ? 0.94 : 0,
          transition: leaving
            ? `opacity ${MINIMIZE_MS}ms cubic-bezier(.4,0,.2,1)`
            : "opacity 600ms cubic-bezier(.4,0,.2,1)",
        }}
      />

      {/* Naslovi iger, ki se prelivajo v ozadju — vidno "pripravljanje" novih iger */}
      {!reduced && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            opacity: leaving ? 0 : showNew ? 0.5 : 0.62,
            transition: "opacity 700ms ease-out",
            color: "#FCFBF8",
          }}
        >
          {games.map((g, i) => {
            const active = i === bgIdx;
            return (
              <div
                key={g.key}
                className="absolute flex flex-col items-center gap-3"
                style={{
                  opacity: active ? 1 : 0,
                  filter: active ? "blur(5px)" : "blur(16px)",
                  transform: `translateY(${active ? 0 : 26}px) scale(${active ? 1 : 0.94})`,
                  transition:
                    "opacity 850ms ease-out, transform 850ms cubic-bezier(.2,.7,.2,1), filter 850ms ease-out",
                }}
              >
                <span
                  className="font-serif font-black tracking-[-0.045em] whitespace-nowrap leading-none"
                  style={{ fontSize: "clamp(3.5rem, 21vw, 9rem)" }}
                >
                  {g.name}
                </span>
                <span
                  style={{
                    width: "min(46vw, 220px)",
                    height: "6px",
                    borderRadius: "3px",
                    backgroundColor: `var(--${g.key})`,
                    opacity: 0.9,
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Podnapis: nove igre se pripravljajo */}
      {!reduced && (
        <div
          className="absolute inset-x-0 flex justify-center"
          style={{
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 34px)",
            color: "#FCFBF8",
            fontSize: "10px",
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            opacity: leaving ? 0 : armed ? 0.72 : 0,
            transition: "opacity 500ms ease-out",
          }}
        >
          {showNew ? "Nove igre so pripravljene" : "Pripravljamo nove igre"}
        </div>
      )}

      {/* Mehka zavesa pod uro za berljivost */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(17,17,15,0.88) 0%, rgba(17,17,15,0.62) 42%, rgba(17,17,15,0) 72%)",
          opacity: leaving ? 0 : armed ? 1 : 0,
          transition: "opacity 600ms ease-out",
        }}
      />


      {/* Kompozicija */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ color: "#FCFBF8" }}
      >
        <div
          style={{
            fontSize: "10px",
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            opacity: leaving ? 0 : armed ? 0.6 : 0,
            transition: "opacity 500ms ease-out",
          }}
        >
          {showNew ? "Nova izdaja" : "Nova izdaja izide"}
        </div>

        {/* Velika ura */}
        <div
          ref={clockRef}
          className="mt-3 font-serif font-black leading-none tabular"
          style={{
            fontSize: "clamp(3rem, 17vw, 7rem)",
            letterSpacing: "-0.03em",
            fontVariantNumeric: "tabular-nums",
            opacity: leaving ? 0 : armed ? 1 : 0,
            textShadow: near
              ? "0 0 42px rgba(252,251,248,0.32)"
              : "0 0 18px rgba(252,251,248,0.14)",
            transform: shrink
              ? `translate(${shrink.x}px, ${shrink.y}px) scale(${shrink.scale})`
              : "translate(0,0) scale(1)",
            transition: leaving
              ? `transform ${MINIMIZE_MS}ms cubic-bezier(.3,0,.2,1), opacity ${MINIMIZE_MS}ms ease-in, text-shadow 400ms ease-out`
              : "opacity 600ms ease-out, text-shadow 600ms ease-out",
          }}
        >
          {clockLabel(delta)}
        </div>

        {/* Pet barvnih črtic */}
        <div className="mt-7 flex items-center" style={{ gap: "10px" }}>
          {DAILY_GAME_KEYS.map((key, i) => (
            <span
              key={key}
              style={{
                width: "30px",
                height: "4px",
                borderRadius: "2px",
                backgroundColor: `var(--${key})`,
                opacity: leaving ? 0 : flash ? 1 : showNew ? 0.9 : armed ? 0.5 : 0,
                filter: flash ? "brightness(1.6)" : "none",
                transform: flash ? "scaleX(1)" : "scaleX(0.9)",
                transition: `opacity 320ms ease-out ${flash ? 0 : i * 110}ms, transform 320ms ease-out ${
                  flash ? 0 : i * 110
                }ms, filter 320ms ease-out`,
                animation:
                  !reduced && !leaving && !showNew
                    ? `fiveam-pulse 1400ms ease-in-out ${i * 110}ms infinite`
                    : undefined,
              }}
            />
          ))}
        </div>

        {/* Številka in datum izdaje */}
        <div
          className="mt-7 flex flex-col items-center gap-2"
          style={{
            opacity: leaving ? 0 : 1,
            transition: "opacity 400ms ease-out",
          }}
        >
          <div className="relative h-[1.5em] font-serif text-2xl md:text-3xl font-black tracking-[-0.02em] leading-none">
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
              style={{
                opacity: showNew ? 0 : 1,
                transform: showNew ? "translateY(-8px)" : "translateY(0)",
                transition: "opacity 520ms ease-out, transform 520ms cubic-bezier(.2,.7,.2,1)",
              }}
            >
              ŠT. {oldNumber}
            </span>
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
              style={{
                opacity: showNew ? 1 : 0,
                transform: showNew ? "translateY(0)" : "translateY(8px)",
                transition: "opacity 520ms ease-out, transform 520ms cubic-bezier(.2,.7,.2,1)",
              }}
            >
              ŠT. {newNumber}
            </span>
          </div>
          <span
            style={{
              fontSize: "11px",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              opacity: showNew ? 0.65 : 0,
              transform: showNew ? "translateY(0)" : "translateY(6px)",
              transition: "opacity 520ms ease-out 120ms, transform 520ms ease-out 120ms",
            }}
          >
            {formatDateSlovenianGenitiveUpper(newDate)}
          </span>
        </div>
      </div>

      <style>{`
        @keyframes fiveam-pulse { 0%,100% { opacity: .35; transform: scaleX(.9); } 50% { opacity: .85; transform: scaleX(1); } }
      `}</style>
    </div>
  );
}
