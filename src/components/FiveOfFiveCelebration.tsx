import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DAILY_GAME_ORDER, getGame, type GameKey } from "@/lib/game-config";
import { formatDuration, formatCountdown, msUntilNextRelease } from "@/lib/time";
import type { DayPlay } from "@/lib/game-flow";
import { buildShareText, shareResult } from "@/lib/share";
import { ShareSheet } from "@/components/ShareSheet";
import { readStreakMirror } from "@/lib/streak-client";
import { getDayTotalPercentile } from "@/lib/games.functions";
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
  totalPoints: number;
  plays: Partial<Record<GameKey, DayPlay>>;
  onClose: () => void;
}

/* --- Časovnica (ms od začetka) --- */
const T_FLIGHT = 250;
const BAR_GAP = 70;
const FLIGHT_DUR = 620;
const T_LINE = T_FLIGHT + BAR_GAP * 4 + FLIGHT_DUR; // 1150
const T_MARK = 1450;
const T_BURST = 2050;
const T_LOGO = 2350;
const T_TEXT = 2600;
const T_STATS = 3200;

function prefersReduced() {
  return (
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/** Vedno pozitivna primerjava z drugimi igralci. */
function percentileLine(pct: number): string {
  const top = Math.max(1, 100 - pct);
  if (pct >= top) return `Boljši rezultat od ${pct} % današnjih igralcev.`;
  return `Med najboljših ${top} % današnjih igralcev.`;
}

/** Luksuzno naraščanje števila (ease-out). */
function BigStat({
  label,
  target,
  format,
  run,
  delay,
}: {
  label: string;
  target: number;
  format: (v: number) => string;
  run: boolean;
  delay: number;
}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let start = 0;
    let cancelled = false;
    const dur = 1200;
    const tick = (t: number) => {
      if (cancelled) return;
      if (!start) start = t;
      const p = Math.min(1, (t - start) / dur);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setValue(target);
    };
    const timer = window.setTimeout(() => {
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [run, target, delay]);
  return (
    <div className="flex-1 min-w-0 px-2">
      <div
        className="font-serif font-black leading-none tabular-nums"
        style={{ fontSize: "clamp(1.7rem, 8vw, 2.6rem)" }}
      >
        {format(value)}
      </div>
      <div className="mt-1.5 eyebrow text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

export function FiveOfFiveCelebration({
  origins,
  date,
  totalMs,
  totalPoints,
  plays,
  onClose,
}: Props) {
  const reduced = prefersReduced();
  const [muted, setMuted] = useState(false);
  const [stage, setStage] = useState(0); // 0 flight, 1 line, 2 mark, 3 confetti, 4 logo, 5 text, 6 stats
  const [sheetOpen, setSheetOpen] = useState(false);
  const [ms, setMs] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [pct, setPct] = useState<number | null>(null);

  const cloneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const burstRef = useRef<HTMLDivElement | null>(null);
  const markHostRef = useRef<HTMLDivElement | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setMuted(isCelebrationMuted());
  }, []);
  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = window.setInterval(() => setMs(msUntilNextRelease()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const m = readStreakMirror();
    if (m) setStreak(m.current);
    function onState(e: Event) {
      setStreak(((e as CustomEvent).detail as { current: number }).current);
    }
    window.addEventListener("top5:streak-state", onState as EventListener);
    return () => window.removeEventListener("top5:streak-state", onState as EventListener);
  }, []);
  useEffect(() => {
    let alive = true;
    getDayTotalPercentile({ data: { date, totalMs: Math.max(0, Math.round(totalMs)) } })
      .then((r) => {
        if (alive && typeof r.percentileFaster === "number") setPct(r.percentileFaster);
      })
      .catch(() => {
        /* percentil ni obvezen */
      });
    return () => {
      alive = false;
    };
  }, [date, totalMs]);


  // Geometrija — vse merjeno relativno na dejansko postavitev (flex, centrirano).
  const vw = typeof window === "undefined" ? 390 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const compact = vw < 640;
  const brandW = Math.min(compact ? 320 : 520, vw - 40);
  // Višina brand znaka se prilagodi višini zaslona, da spodnji del ostane viden.
  const fit = Math.max(0.55, Math.min(1, (vh - 470) / 260));
  const barsAreaH = Math.round((compact ? 150 : 190) * fit);
  const logoH = Math.round((compact ? 84 : 100) * fit);
  const brandH = barsAreaH + logoH;
  const barH = compact ? 12 : 15;
  const D = compact ? Math.min(320, vw - 40) : 520;

  const markHeights = (compact ? [96, 128, 110, 142, 104] : [118, 158, 134, 176, 126]).map((h) =>
    Math.round(h * fit),
  );
  const markRotations = [-5, 2, -1, 4, -3];

  /* --- Let dejanskih (kloniranih) črtic --- */
  useLayoutEffect(() => {
    const t0 = performance.now();
    const push = (fn: () => void, at: number) => {
      timers.current.push(window.setTimeout(fn, Math.max(0, at - (performance.now() - t0))));
    };

    const host = markHostRef.current?.getBoundingClientRect();
    const lineLeft = host ? host.left : vw / 2 - brandW / 2;
    const segW = (host ? host.width : brandW) / 5;
    const targetY = (host ? host.top : vh * 0.3) + barsAreaH - 12 - barH;

    origins.forEach((o, i) => {
      const el = cloneRefs.current[i];
      if (!el) return;
      const targetX = lineLeft + i * segW;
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

    push(() => setStage(1), reduced ? 120 : T_LINE);
    push(
      () => {
        setStage(2);
        playCelebrationCue("whoosh");
      },
      reduced ? 220 : T_MARK,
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
      reduced ? 460 : T_BURST,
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- Delci iz logotipa --- */
  function burst() {
    const host = burstRef.current;
    if (!host) return;
    const n = 96;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      const key = DAILY_GAME_ORDER[i % 5];
      const w = 6 + Math.random() * 10;
      const h = 10 + Math.random() * 18;
      el.style.cssText = `position:absolute;left:50%;top:28%;width:${w}px;height:${h}px;background:var(--${key});border-radius:2px;will-change:transform,opacity`;
      host.appendChild(el);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.25;
      const dist = D * (0.35 + Math.random() * 0.95);
      const dx = Math.cos(a) * dist;
      const dy = Math.sin(a) * dist;
      const dur = 900 + Math.random() * 700;
      const spin = 360 + Math.random() * 720;
      el.animate(
        [
          {
            transform: `translate(-50%,-50%) translate(${Math.cos(a) * D * 0.18}px, ${Math.sin(a) * D * 0.12}px) rotate(0deg)`,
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

  const shareText = buildShareText(date, plays);

  async function doShare() {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share === "function") {
      const res = await shareResult(shareText);
      if (res === "shared") return;
    }
    setSheetOpen(true);
  }

  const markVisible = stage >= 1;

  const body = (
    <div
      data-celebration
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Vseh pet rešenih"
      style={{
        background: "color-mix(in oklab, var(--background) 92%, transparent)",
        backdropFilter: "blur(10px)",
      }}
    >
      {/* zgornja orodna vrstica */}
      <div
        className="fixed inset-x-0 top-0 z-30 flex items-center justify-end gap-2 px-4 py-3"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}
      >
        <button
          onClick={() => {
            const m = !muted;
            setMuted(m);
            setCelebrationMuted(m);
          }}
          className="eyebrow text-muted-foreground hover:text-foreground"
          aria-label={muted ? "Vklopi zvok" : "Izklopi zvok"}
        >
          {muted ? "Zvok ×" : "Zvok ✓"}
        </button>
        <button
          onClick={onClose}
          aria-label="Zapri"
          className="h-9 w-9 flex items-center justify-center border border-foreground text-foreground text-lg leading-none"
        >
          ×
        </button>
      </div>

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
            zIndex: 10,
          }}
        />
      ))}

      {/* vsebina — centrirana in scrollable v vseh formatih */}
      <div className="min-h-full flex flex-col items-center justify-center px-5 py-16">
        <div
          ref={markHostRef}
          style={{
            position: "relative",
            width: brandW,
            height: brandH,
            opacity: markVisible ? 1 : 0,
            animation: stage === 1 ? "t5snap 260ms cubic-bezier(0.3,1.6,0.4,1)" : undefined,
          }}
        >
          <div
            aria-hidden
            style={{ position: "absolute", left: 0, right: 0, top: 0, height: barsAreaH }}
          >
            {DAILY_GAME_ORDER.map((key, i) => {
              const baseW = brandW / 5;
              const lifted = stage >= 2;
              return (
                <span
                  key={key}
                  style={{
                    position: "absolute",
                    left: i * baseW + Math.max(5, baseW * 0.08),
                    bottom: lifted ? 0 + Math.abs(2 - i) * 5 : 12,
                    width: Math.max(40, baseW * 0.84),
                    height: lifted ? markHeights[i] : barH,
                    backgroundColor: `var(--${key})`,
                    borderRadius: 4,
                    transform: lifted
                      ? `translateY(${i % 2 === 0 ? -8 : 3}px) rotate(${markRotations[i]}deg)`
                      : "translateY(0) rotate(0deg)",
                    transformOrigin: "center bottom",
                    transition:
                      "height 640ms cubic-bezier(0.16,1,0.3,1), bottom 640ms cubic-bezier(0.16,1,0.3,1), transform 640ms cubic-bezier(0.16,1,0.3,1), opacity 260ms ease",
                    boxShadow: lifted
                      ? "0 18px 36px color-mix(in oklab, var(--foreground) 10%, transparent)"
                      : undefined,
                  }}
                />
              );
            })}
          </div>
          <div ref={burstRef} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />

          {/* logo v sredini */}
          <div
            className="absolute inset-x-0 bottom-0 flex items-center justify-center"
            style={{
              height: logoH,
              opacity: stage >= 4 ? 1 : 0,
              animation: stage >= 4 ? "t5logo 520ms cubic-bezier(0.34,1.56,0.64,1) both" : undefined,
            }}
          >
            <h1
              className="font-serif font-black tracking-tight leading-[0.9]"
              style={{ fontSize: Math.max(40, Math.min(brandW * 0.18, logoH * 0.8)) }}
            >
              Top5<span className="italic font-normal">ob</span>5
            </h1>
          </div>
        </div>

        {/* besedilo pod animacijo */}
        <div className="w-full max-w-md text-center mt-5">
          <div
            style={{
              opacity: stage >= 5 ? 1 : 0,
              animation: stage >= 5 ? "t5up 420ms ease both" : undefined,
            }}
          >
            <div className="eyebrow text-muted-foreground">Vseh pet.</div>
            <div
              className="font-serif font-black tabular-nums leading-none mt-1"
              style={{ fontSize: "clamp(2rem, 10vw, 3.2rem)" }}
            >
              5/5
            </div>
            {streak > 0 && (
              <div className="mt-2 inline-flex items-baseline gap-2 border-2 border-foreground px-4 py-1.5">
                <span className="eyebrow text-muted-foreground">Niz</span>
                <span
                  className="font-serif font-black tabular-nums leading-none"
                  style={{ fontSize: "clamp(1.5rem, 7vw, 2.2rem)" }}
                >
                  {streak}
                </span>
                <span className="eyebrow text-muted-foreground">
                  {streak === 1 ? "dan" : "dni"}
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              opacity: stage >= 6 ? 1 : 0,
              animation: stage >= 6 ? "t5up 460ms ease 80ms both" : undefined,
            }}
          >
            {/* dve ključni številki — skupni čas in skupne točke */}
            <div className="mt-5 flex items-stretch justify-center gap-4">
              <BigStat
                label="Skupni čas"
                target={totalMs}
                format={(v) => formatDuration(Math.round(v))}
                run={stage >= 6}
                delay={120}
              />
              <div aria-hidden className="w-px bg-border" />
              <BigStat
                label="Točke"
                target={totalPoints}
                format={(v) => String(Math.round(v))}
                run={stage >= 6}
                delay={260}
              />
            </div>

            {pct !== null && (
              <p className="mt-3 font-serif text-[15px] md:text-base leading-snug">
                {percentileLine(pct)}
              </p>
            )}

            {/* barvne črtice petih iger kot podpis */}
            <div aria-hidden className="mt-4 flex items-center justify-center gap-1.5">
              {DAILY_GAME_ORDER.map((k) => (
                <span
                  key={k}
                  title={getGame(k)!.name}
                  style={{
                    width: 34,
                    height: 6,
                    borderRadius: 2,
                    backgroundColor: `var(--${k})`,
                  }}
                />
              ))}
            </div>

            {/* deljenje — glavno dejanje */}
            <button
              onClick={doShare}
              className="mt-5 w-full inline-flex items-center justify-center border-2 border-foreground bg-foreground text-background px-6 h-14 eyebrow text-[13px]"
            >
              Deli svoj 5/5 s prijatelji →
            </button>
            <pre className="mt-2 mx-auto max-w-[19rem] whitespace-pre-wrap text-left font-sans text-[11px] leading-snug text-muted-foreground">
              {shareText}
            </pre>

            {/* odštevanje do 5.00 — poudarjeno */}
            <div className="mt-5 border-t border-border pt-4">
              <div className="eyebrow text-muted-foreground">Nove uganke čez</div>
              <div
                className="font-serif font-black tabular-nums leading-none mt-1"
                style={{ fontSize: "clamp(2rem, 11vw, 3rem)" }}
              >
                {ms === null ? "--:--:--" : formatCountdown(ms)}
              </div>
              <div className="mt-1 eyebrow text-muted-foreground normal-case">
                Vidimo se jutri ob 5.00.
              </div>
            </div>
          </div>
        </div>

      </div>

      {sheetOpen && <ShareSheet text={shareText} onClose={() => setSheetOpen(false)} />}

      <style>{`
        @keyframes t5snap { 0% { transform: scale(1) } 40% { transform: scale(1.06) } 100% { transform: scale(1) } }
        @keyframes t5logo { 0% { opacity: 0; transform: scale(0.85) } 70% { opacity: 1; transform: scale(1.04) } 100% { opacity: 1; transform: scale(1) } }
        @keyframes t5up { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
      `}</style>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(body, document.body);
}
