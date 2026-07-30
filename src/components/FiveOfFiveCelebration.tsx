import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DAILY_GAME_ORDER, getGame, type GameKey } from "@/lib/game-config";
import { formatDuration, formatCountdown, msUntilNextRelease } from "@/lib/time";
import type { DayPlay } from "@/lib/game-flow";
import { buildShareText, shareResult } from "@/lib/share";
import {
  isCelebrationMuted,
  setCelebrationMuted,
  playCelebrationCue,
} from "@/lib/celebrationAudio";

export interface BarOrigin {
  key: GameKey;
  rect: { left: number; top: number; width: number; height: number };
}

interface Props {
  origins: BarOrigin[];
  date: string;
  totalMs: number;
  plays: Partial<Record<GameKey, DayPlay>>;
  onClose: () => void;
}

/* --- Časovnica (ms od začetka) --- */
const T_FLIGHT = 250;
const BAR_GAP = 70;
const FLIGHT_DUR = 620;
const T_LINE = T_FLIGHT + BAR_GAP * 4 + FLIGHT_DUR; // 1150
const T_MORPH = 1450;
const MORPH_DUR = 900;
const T_CIRCLE = T_MORPH + MORPH_DUR; // 2350
const T_LOGO = 2700;
const T_TEXT = 2900;
const T_STATS = 3500;

const SAMPLES = 64;

function prefersReduced() {
  return (
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

export function FiveOfFiveCelebration({ origins, date, totalMs, plays, onClose }: Props) {
  const reduced = prefersReduced();
  const [muted, setMuted] = useState(false);
  const [stage, setStage] = useState(0); // 0 flight, 1 line, 2 morph, 3 circle, 4 logo, 5 text, 6 stats
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [ms, setMs] = useState<number | null>(null);

  const cloneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const burstRef = useRef<HTMLDivElement | null>(null);
  const rotRef = useRef<HTMLDivElement | null>(null);
  const timers = useRef<number[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    setMuted(isCelebrationMuted());
  }, []);
  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = window.setInterval(() => setMs(msUntilNextRelease()), 1000);
    return () => clearInterval(t);
  }, []);

  // Geometrija
  const vw = typeof window === "undefined" ? 390 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const D = vw < 640 ? Math.min(240, vw - 110) : 320;
  const R = 170; // v SVG enotah (viewBox 400)
  const unit = D / 400;
  const lineW = Math.min(300, vw * 0.72);
  const barH = 12 * unit; // debelina v px, usklajena s stroke-width 10
  const cx = vw / 2;
  const cy = Math.round(vh * 0.42);
  const segW = lineW / 5;
  const lineLeft = cx - lineW / 2;
  const Wl = lineW / unit; // dolžina ravne črte v SVG enotah

  /* --- Let dejanskih (kloniranih) črtic --- */
  useLayoutEffect(() => {
    const t0 = performance.now();
    const push = (fn: () => void, at: number) => {
      timers.current.push(window.setTimeout(fn, Math.max(0, at - (performance.now() - t0))));
    };

    origins.forEach((o, i) => {
      const el = cloneRefs.current[i];
      if (!el) return;
      const targetX = lineLeft + i * segW;
      const targetY = cy - barH / 2;
      const dx = targetX - o.rect.left;
      const dy = targetY - o.rect.top;
      const sx = segW / Math.max(1, o.rect.width);
      const sy = barH / Math.max(1, o.rect.height);
      if (reduced) {
        el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
        return;
      }
      const lift = (i % 2 === 0 ? -1 : 1) * (40 + i * 6);
      el.animate(
        [
          { transform: "translate(0px, 0px) scale(1,1) rotate(0deg)", offset: 0 },
          {
            transform: `translate(0px, ${dy > 0 ? -4 : 4}px) scale(1.08,1.4) rotate(0deg)`,
            offset: 0.08,
          },
          {
            transform: `translate(${dx * 0.55}px, ${dy * 0.55 + lift}px) scale(${(1 + sx) / 2}, ${(1 + sy) / 2}) rotate(${i % 2 ? 8 : -8}deg)`,
            offset: 0.55,
          },
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(0deg)`, offset: 1 },
        ],
        {
          duration: FLIGHT_DUR,
          delay: T_FLIGHT + i * BAR_GAP,
          easing: "cubic-bezier(0.2, 0.9, 0.25, 1.05)",
          fill: "both",
        },
      );
      push(() => playCelebrationCue(`bar${i}` as "bar0"), T_FLIGHT + i * BAR_GAP + FLIGHT_DUR - 40);
    });

    const scale = reduced ? 0.35 : 1;
    push(() => setStage(1), reduced ? 120 : T_LINE);
    push(
      () => {
        setStage(2);
        playCelebrationCue("whoosh");
      },
      reduced ? 200 : T_MORPH,
    );
    push(
      () => {
        setStage(3);
        playCelebrationCue("close");
        if (!reduced) burst();
        try {
          if (navigator.vibrate) navigator.vibrate([12, 40, 18]);
        } catch {
          /* ignore */
        }
      },
      reduced ? 200 + MORPH_DUR * scale : T_CIRCLE,
    );
    push(
      () => {
        setStage(4);
        playCelebrationCue("sparkle");
      },
      reduced ? 700 : T_LOGO,
    );
    push(() => setStage(5), reduced ? 850 : T_TEXT);
    push(() => setStage(6), reduced ? 1000 : T_STATS);

    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- Pravi morph: ravna črta -> krožnica --- */
  function pathFor(i: number, p: number) {
    const pts: string[] = [];
    for (let s = 0; s <= SAMPLES; s++) {
      const u = (i + s / SAMPLES) / 5;
      const lx = 200 - Wl / 2 + u * Wl;
      const ly = 200;
      const a = (-90 + u * 360) * (Math.PI / 180);
      const ax = 200 + R * Math.cos(a);
      const ay = 200 + R * Math.sin(a);
      // konca se ukrivita najprej
      const edge = Math.abs(u - 0.5) * 2;
      const k = Math.min(1, p * (0.75 + 0.5 * edge));
      pts.push(`${(lx + (ax - lx) * k).toFixed(2)},${(ly + (ay - ly) * k).toFixed(2)}`);
    }
    return `M${pts.join("L")}`;
  }

  function renderMorph(p: number) {
    for (let i = 0; i < 5; i++) pathRefs.current[i]?.setAttribute("d", pathFor(i, p));
  }

  useLayoutEffect(() => {
    renderMorph(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage !== 2) return;
    const dur = reduced ? MORPH_DUR * 0.35 : MORPH_DUR;
    const start = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      renderMorph(e);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  /* --- Delci iz logotipa --- */
  function burst() {
    const host = burstRef.current;
    if (!host) return;
    const n = 64;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      const key = DAILY_GAME_ORDER[i % 5];
      const w = 5 + Math.random() * 6;
      const h = 8 + Math.random() * 10;
      el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;background:var(--${key});will-change:transform,opacity`;
      host.appendChild(el);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.25;
      const dist = D * (0.5 + Math.random() * 0.9);
      const dx = Math.cos(a) * dist;
      const dy = Math.sin(a) * dist;
      const dur = 900 + Math.random() * 700;
      const spin = 360 + Math.random() * 720;
      el.animate(
        [
          {
            transform: `translate(-50%,-50%) translate(${Math.cos(a) * D * 0.45}px, ${Math.sin(a) * D * 0.45}px) rotate(0deg)`,
            opacity: 1,
          },
          {
            transform: `translate(-50%,-50%) translate(${dx * 0.8}px, ${dy * 0.8 - 20}px) rotate(${spin * 0.6}deg)`,
            opacity: 1,
            offset: 0.55,
          },
          {
            transform: `translate(-50%,-50%) translate(${dx}px, ${dy + D * 0.7}px) rotate(${spin}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: dur,
          easing: "cubic-bezier(0.15,0.7,0.3,1)",
          fill: "forwards",
        },
      );
      setTimeout(() => el.remove(), dur + 120);
    }
  }

  async function doShare() {
    const res = await shareResult(buildShareText(date, plays));
    if (res === "copied") setShareMsg("Kopirano v odložišče");
    else if (res === "failed") setShareMsg("Deljenje ni uspelo");
    if (res !== "shared") setTimeout(() => setShareMsg(null), 2500);
  }

  const svgVisible = stage >= 1;
  const spinClass = stage >= 3 ? (reduced ? "" : "t5-spin") : "";

  const body = (
    <div
      className="fixed inset-0 z-[70] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Vseh pet rešenih"
      style={{
        background: "color-mix(in oklab, var(--background) 88%, transparent)",
        backdropFilter: "blur(10px)",
      }}
    >
      {/* mute */}
      <button
        onClick={() => {
          const m = !muted;
          setMuted(m);
          setCelebrationMuted(m);
        }}
        className="absolute right-4 top-4 z-20 eyebrow text-muted-foreground hover:text-foreground"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
        aria-label={muted ? "Vklopi zvok" : "Izklopi zvok"}
      >
        {muted ? "Zvok ×" : "Zvok ✓"}
      </button>

      {/* leteče klonirane črtice */}
      {origins.map((o, i) => (
        <div
          key={o.key}
          ref={(el) => {
            cloneRefs.current[i] = el;
          }}
          style={{
            position: "fixed",
            left: o.rect.left,
            top: o.rect.top,
            width: o.rect.width,
            height: o.rect.height,
            backgroundColor: `var(--${o.key})`,
            borderRadius: 2,
            transformOrigin: "top left",
            opacity: stage >= 1 ? 0 : 1,
            willChange: "transform",
          }}
        />
      ))}

      {/* črta -> krog */}
      <div
        style={{
          position: "fixed",
          left: cx - D / 2,
          top: cy - D / 2,
          width: D,
          height: D,
          opacity: svgVisible ? 1 : 0,
          animation: stage === 1 ? "t5snap 260ms cubic-bezier(0.3,1.6,0.4,1)" : undefined,
        }}
      >
        <div ref={rotRef} className={spinClass} style={{ width: "100%", height: "100%" }}>
          <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden>
            {DAILY_GAME_ORDER.map((key, i) => (
              <path
                key={key}
                ref={(el) => {
                  pathRefs.current[i] = el;
                }}
                fill="none"
                stroke={`var(--${key})`}
                strokeWidth={12}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>
        </div>
        <div ref={burstRef} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />

        {/* logo v sredini */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            opacity: stage >= 4 ? 1 : 0,
            animation: stage >= 4 ? "t5logo 520ms cubic-bezier(0.34,1.56,0.64,1) both" : undefined,
          }}
        >
          <h1
            className="font-serif font-black tracking-tight leading-[0.9]"
            style={{ fontSize: D * 0.155 }}
          >
            Top5<span className="italic font-normal">ob</span>5
          </h1>
        </div>
      </div>

      {/* besedilo pod krogom */}
      <div className="absolute inset-x-0 px-6 text-center" style={{ top: cy + D / 2 + 16 }}>
        <div
          style={{
            opacity: stage >= 5 ? 1 : 0,
            animation: stage >= 5 ? "t5up 420ms ease both" : undefined,
          }}
        >
          <div className="eyebrow text-muted-foreground">Vseh pet.</div>
          <div
            className="font-serif font-black tabular-nums leading-none mt-1"
            style={{ fontSize: "clamp(2.4rem, 12vw, 3.6rem)" }}
          >
            5/5
          </div>
          <p className="mt-2 font-serif text-lg md:text-xl leading-snug">
            Bravo — današnji Top5ob5 je rešen.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Rešil si vseh pet današnjih ugank.</p>
        </div>

        <div
          style={{
            opacity: stage >= 6 ? 1 : 0,
            animation: stage >= 6 ? "t5up 460ms ease 80ms both" : undefined,
          }}
        >
          <div className="mt-4 flex items-center justify-center gap-4 eyebrow text-muted-foreground">
            <span>
              Skupni čas{" "}
              <span className="text-foreground tabular-nums font-bold">
                {formatDuration(totalMs)}
              </span>
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            {DAILY_GAME_ORDER.map((k) => (
              <span key={k} className="eyebrow text-muted-foreground normal-case">
                <span style={{ color: `var(--${k})` }}>■</span> {getGame(k)!.name}{" "}
                <span className="tabular-nums text-foreground">
                  {plays[k]?.solved ? formatDuration(plays[k]!.totalMs) : "—"}
                </span>
              </span>
            ))}
          </div>
          <button
            onClick={doShare}
            className="mt-5 inline-flex items-center border-2 border-foreground bg-foreground text-background px-6 h-12 eyebrow"
          >
            Deli svoj 5/5 →
          </button>
          {shareMsg && (
            <div className="mt-2 eyebrow text-muted-foreground normal-case" role="status">
              {shareMsg}
            </div>
          )}
          <div className="mt-4 eyebrow text-muted-foreground">
            Nove uganke čez{" "}
            <span className="text-foreground tabular-nums font-bold">
              {ms === null ? "--:--:--" : formatCountdown(ms)}
            </span>
          </div>
          <div className="mt-1 eyebrow text-muted-foreground normal-case">
            Vidimo se jutri ob 5.00.
          </div>
          <button
            onClick={onClose}
            className="mt-4 eyebrow text-muted-foreground hover:text-foreground"
          >
            Zapri
          </button>
        </div>
      </div>

      <style>{`
        @keyframes t5snap { 0% { transform: scale(1) } 40% { transform: scale(1.06) } 100% { transform: scale(1) } }
        @keyframes t5logo { 0% { opacity: 0; transform: scale(0.85) } 70% { opacity: 1; transform: scale(1.04) } 100% { opacity: 1; transform: scale(1) } }
        @keyframes t5up { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        @keyframes t5spinFast { from { transform: rotate(0deg) } to { transform: rotate(1080deg) } }
        @keyframes t5spinSlow { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
        .t5-spin {
          animation: t5spinFast 850ms cubic-bezier(0.5,0,0.15,1) both,
                     t5spinSlow 12s linear 850ms infinite;
        }
        .t5-spin { filter: drop-shadow(0 0 0 transparent); }
      `}</style>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(body, document.body);
}
