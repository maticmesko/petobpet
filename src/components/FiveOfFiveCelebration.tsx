import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DAILY_GAME_ORDER, getGame, type GameKey } from "@/lib/game-config";
import { formatDuration, formatCountdown, msUntilNextRelease } from "@/lib/time";
import { computeScore } from "@/lib/scoring";
import type { DayPlay } from "@/lib/game-flow";
import { buildShareText } from "@/lib/share";
import { renderShareImage, resolveGameColor } from "@/lib/share-image";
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
const T_FLIGHT = 200;
const BAR_GAP = 70;
const FLIGHT_DUR = 620;
const T_LAND = T_FLIGHT + BAR_GAP * 4 + FLIGHT_DUR; // 1100
const T_BURST = T_LAND + 120;
const T_TEXT = T_LAND + 300;
const T_STATS = T_LAND + 600;

type Fmt = "story" | "square" | "text";
const SITE = "https://5ob5.si";

function prefersReduced() {
  return (
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/** "2026-09-30" → "30. 9. 2026" */
function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
}

function percentileLine(pct: number): string {
  const top = Math.max(1, 100 - pct);
  if (pct >= top) return `Boljši rezultat od ${pct} % današnjih igralcev.`;
  return `Med najboljših ${top} % današnjih igralcev.`;
}

function streakWord(n: number) {
  return n === 1 ? "dan" : "dni";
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
  const [stage, setStage] = useState(0); // 0 let, 1 pristanek, 5 besedilo, 6 vse
  const [ms, setMs] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [pct, setPct] = useState<number | null>(null);
  const [fmt, setFmt] = useState<Fmt>("story");
  const [flash, setFlash] = useState<string | null>(null);

  const cloneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const burstRef = useRef<HTMLDivElement | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => setMuted(isCelebrationMuted()), []);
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
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [date, totalMs]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);

  const rows = useMemo(
    () =>
      DAILY_GAME_ORDER.map((key) => {
        const p = plays[key];
        const t = Math.max(0, p?.totalMs ?? 0);
        return {
          key,
          name: getGame(key)!.name,
          time: formatDuration(t),
          score: p?.solved
            ? computeScore({ solved: true, durationMs: t, hintsUsed: p.hintsUsed })
            : 0,
        };
      }),
    [plays],
  );
  const total = formatDuration(Math.max(0, totalMs));
  const dateLabel = shortDate(date);
  const shareText = buildShareText(date, plays);

  /* --- Let kloniranih črtic v vrstico pod 5/5 --- */
  useLayoutEffect(() => {
    const t0 = performance.now();
    const push = (fn: () => void, at: number) => {
      timers.current.push(window.setTimeout(fn, Math.max(0, at - (performance.now() - t0))));
    };
    origins.forEach((o, i) => {
      const el = cloneRefs.current[i];
      const slot = slotRefs.current[i]?.getBoundingClientRect();
      if (!el || !slot) return;
      const dx = slot.left - o.rect.left;
      const dy = slot.top - o.rect.top;
      const sx = slot.width / Math.max(1, o.rect.width);
      const sy = slot.height / Math.max(1, o.rect.height);
      if (reduced) {
        el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
        return;
      }
      const lift = (i % 2 === 0 ? -1 : 1) * (40 + i * 6);
      el.animate(
        [
          { transform: "translate(0px, 0px) scale(1,1) rotate(0deg)" },
          {
            transform: `translate(${dx * 0.55}px, ${dy * 0.55 + lift}px) scale(${(1 + sx) / 2}, ${(1 + sy) / 2}) rotate(${i % 2 ? 8 : -8}deg)`,
            offset: 0.55,
          },
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(0deg)` },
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
    push(() => setStage(1), reduced ? 80 : T_LAND);
    push(
      () => {
        playCelebrationCue("close");
        if (!reduced) burst();
        try {
          navigator.vibrate?.([12, 40, 18]);
        } catch {
          /* ignore */
        }
      },
      reduced ? 120 : T_BURST,
    );
    push(
      () => {
        setStage(5);
        playCelebrationCue("sparkle");
      },
      reduced ? 160 : T_TEXT,
    );
    push(() => setStage(6), reduced ? 200 : T_STATS);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function burst() {
    const host = burstRef.current;
    if (!host) return;
    const n = 80;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      const key = DAILY_GAME_ORDER[i % 5];
      const w = 5 + Math.random() * 8;
      const h = 8 + Math.random() * 14;
      el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;background:var(--${key});border-radius:2px`;
      host.appendChild(el);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.25;
      const dist = 120 + Math.random() * 220;
      const dx = Math.cos(a) * dist;
      const dy = Math.sin(a) * dist;
      const dur = 900 + Math.random() * 600;
      el.animate(
        [
          { transform: "translate(-50%,-50%) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(-50%,-50%) translate(${dx}px, ${dy + 220}px) rotate(${360 + Math.random() * 540}deg)`,
            opacity: 0,
          },
        ],
        { duration: dur, easing: "cubic-bezier(0.15,0.7,0.3,1)", fill: "forwards" },
      );
      setTimeout(() => el.remove(), dur + 120);
    }
  }

  /* --- Deljenje --- */
  async function imageFile(kind: "story" | "square") {
    const blob = await renderShareImage(kind, {
      date: dateLabel,
      total,
      streak,
      rows: rows.map((r) => ({ ...r, color: resolveGameColor(r.key) })),
    });
    if (!blob) return null;
    return new File([blob], `top5ob5-${date}-${kind}.png`, { type: "image/png" });
  }

  async function shareImage(kind: "story" | "square") {
    setFmt(kind);
    const file = await imageFile(kind);
    if (!file) return setFlash("Slike ni bilo mogoče pripraviti");
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: SITE });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    // Namizni brskalnik: prenesi sliko.
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setFlash("Slika je prenesena");
  }

  function openUrl(url: string) {
    window.open(url, "_blank", "noopener");
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(shareText);
      setFlash("Besedilo kopirano");
    } catch {
      setFlash("Kopiranje ni uspelo");
    }
  }

  async function shareMore() {
    try {
      if (navigator.share) {
        if (fmt === "text") await navigator.share({ text: shareText });
        else {
          const file = await imageFile(fmt);
          if (file && navigator.canShare?.({ files: [file] }))
            await navigator.share({ files: [file], text: SITE });
          else await navigator.share({ text: shareText });
        }
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    await copyText();
  }

  const enc = encodeURIComponent(shareText);
  const targets: Array<{ label: string; mono: string; solid: boolean; run: () => void }> = [
    { label: "Instagram", mono: "IG", solid: true, run: () => shareImage("story") },
    {
      label: "WhatsApp",
      mono: "WA",
      solid: true,
      run: () => {
        setFmt("text");
        openUrl(`https://wa.me/?text=${enc}`);
      },
    },
    {
      label: "Messenger",
      mono: "M",
      solid: true,
      run: () => {
        setFmt("text");
        openUrl(`fb-messenger://share/?link=${encodeURIComponent(SITE)}`);
      },
    },
    {
      label: "SMS",
      mono: "SMS",
      solid: true,
      run: () => {
        setFmt("text");
        window.location.href = `sms:?&body=${enc}`;
      },
    },
    { label: "Facebook", mono: "f", solid: true, run: () => shareImage("square") },
    {
      label: "E-pošta",
      mono: "@",
      solid: true,
      run: () => {
        setFmt("text");
        window.location.href = `mailto:?subject=${encodeURIComponent(`Top5ob5 · ${dateLabel}`)}&body=${enc}`;
      },
    },
    { label: "Več …", mono: "···", solid: false, run: shareMore },
    {
      label: "Kopiraj",
      mono: "⧉",
      solid: false,
      run: () => {
        setFmt("text");
        copyText();
      },
    },
  ];

  const show = (s: number) => ({
    opacity: stage >= s ? 1 : 0,
    animation: stage >= s && !reduced ? "t5up 420ms ease both" : undefined,
  });

  const body = (
    <div
      data-celebration
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-background"
      role="dialog"
      aria-modal="true"
      aria-label="Vseh pet rešenih"
    >
      <div
        className="sticky top-0 z-30 flex items-center justify-end gap-3 bg-background px-4 py-3"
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
          className="h-9 w-9 flex items-center justify-center text-2xl leading-none text-foreground"
        >
          ×
        </button>
      </div>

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
            zIndex: 40,
            pointerEvents: "none",
          }}
        />
      ))}

      <div className="mx-auto w-full max-w-[480px] px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {/* glava */}
        <div className="relative pt-6 text-center">
          <div ref={burstRef} aria-hidden className="pointer-events-none absolute inset-0" />
          <div
            className="font-serif font-black leading-none tracking-[-0.04em] tabular-nums"
            style={{ fontSize: "clamp(6rem, 30vw, 9rem)", ...show(5) }}
          >
            5/5
          </div>
          <div aria-hidden className="mt-4 flex items-center justify-center gap-[7px]">
            {DAILY_GAME_ORDER.map((k, i) => (
              <span
                key={k}
                ref={(el) => {
                  slotRefs.current[i] = el;
                }}
                style={{
                  width: 30,
                  height: 5,
                  borderRadius: 2,
                  backgroundColor: `var(--${k})`,
                  opacity: stage >= 1 ? 1 : 0,
                }}
              />
            ))}
          </div>
          <div style={show(5)}>
            <p className="mt-4 eyebrow text-muted-foreground">
              {dateLabel}
              {streak > 0 && ` · Niz ${streak} ${streakWord(streak)}`}
            </p>
            <h1 className="mt-3 font-serif text-[28px] font-black leading-tight">
              Vseh pet rešenih.
            </h1>
            <p className="mt-2 text-[15px] leading-snug text-muted-foreground">
              Čestitamo, danes ti je uspelo rešiti vse uganke. Nove pridejo jutri ob 5:00.
            </p>
            {pct !== null && <p className="mt-2 font-serif text-[15px]">{percentileLine(pct)}</p>}
          </div>
        </div>

        <div style={show(6)}>
          {/* tabela iger */}
          <div className="mt-8">
            {rows.map((r) => (
              <div
                key={r.key}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-6 border-b border-border py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="h-5 w-[3px] rounded-sm"
                    style={{ backgroundColor: `var(--${r.key})` }}
                  />
                  <span className="text-[15px] font-bold">{r.name}</span>
                </div>
                <span className="text-[15px] tabular-nums text-muted-foreground">{r.time}</span>
                <span className="w-12 text-right text-[15px] font-bold tabular-nums">
                  {r.score}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3 text-[13px] font-bold">
              <span>
                Skupaj {total} · {totalPoints.toLocaleString("sl-SI")} točk
              </span>
              {streak > 0 && (
                <span>
                  Niz {streak} {streakWord(streak)}
                </span>
              )}
            </div>
          </div>

          {/* deljenje */}
          <div className="mt-10 flex flex-col gap-4">
            <div className="flex items-baseline justify-between border-b border-foreground pb-2.5">
              <h2 className="font-serif text-[22px] font-black leading-none">Pohvali se</h2>
              <span className="text-xs text-muted-foreground">brez razkritja odgovorov</span>
            </div>
            <div
              className="flex overflow-hidden rounded-lg border border-foreground"
              role="tablist"
            >
              {(
                [
                  ["story", "Story 9:16"],
                  ["square", "Kvadrat"],
                  ["text", "Besedilo"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={fmt === k}
                  onClick={() => setFmt(k)}
                  className={`flex-1 whitespace-nowrap px-1.5 py-2 text-xs font-bold ${fmt === k ? "bg-foreground text-background" : "text-foreground"}`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="flex justify-center py-1.5">
              {fmt === "story" && (
                <div className="share-story flex h-[356px] w-[200px] flex-col rounded-2xl px-[18px] py-5 shadow-[0_12px_30px_rgb(0_0_0/0.18)]">
                  <div className="font-serif text-xl font-black tracking-[-0.03em]">
                    Top5<span className="font-normal italic">ob</span>5
                  </div>
                  <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] opacity-60">
                    {dateLabel}
                  </div>
                  <div className="mt-[22px] font-serif text-[76px] font-black leading-none tracking-[-0.04em]">
                    5/5
                  </div>
                  <div className="mt-1 text-xs opacity-70">
                    v {total}
                    {streak > 0 && ` · niz ${streak} ${streakWord(streak)}`}
                  </div>
                  <div className="mt-auto flex flex-col gap-[7px]">
                    {rows.map((r) => (
                      <div key={r.key} className="flex items-center gap-2 text-[11px]">
                        <span
                          className="h-2.5 w-2.5 rounded-[2px]"
                          style={{ backgroundColor: `var(--${r.key})` }}
                        />
                        <span className="flex-1">{r.name}</span>
                        <span className="tabular-nums opacity-70">{r.time}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 text-[10px] font-bold tracking-[0.08em] opacity-60">
                    5ob5.si
                  </div>
                </div>
              )}
              {fmt === "square" && (
                <div className="flex h-[260px] w-[260px] flex-col rounded-2xl border border-border bg-card p-5 shadow-[0_12px_30px_rgb(0_0_0/0.08)]">
                  <div className="flex items-baseline justify-between">
                    <div className="font-serif text-lg font-black tracking-[-0.03em]">
                      Top5<span className="font-normal italic">ob</span>5
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      {dateLabel}
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-baseline gap-2.5">
                    <div className="font-serif text-[58px] font-black leading-none tracking-[-0.04em]">
                      5/5
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {total}
                      {streak > 0 && ` · niz ${streak}`}
                    </div>
                  </div>
                  <div className="mt-auto grid grid-cols-5 gap-1.5">
                    {rows.map((r) => (
                      <div key={r.key} className="flex flex-col items-center gap-[5px]">
                        <span
                          className="aspect-square w-full rounded-md"
                          style={{ backgroundColor: `var(--${r.key})` }}
                        />
                        <span className="text-[10px] font-bold tabular-nums">{r.time}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 text-[10px] font-bold tracking-[0.08em] text-muted-foreground">
                    5ob5.si
                  </div>
                </div>
              )}
              {fmt === "text" && (
                <div className="w-full whitespace-pre-wrap rounded-[14px_14px_14px_4px] bg-muted px-4 py-3.5 text-sm leading-[1.55] tabular-nums">
                  {shareText}
                </div>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {targets.map((t) => (
                <button
                  key={t.label}
                  onClick={t.run}
                  className="flex flex-col items-center gap-1.5 active:opacity-60"
                >
                  <span
                    className={`grid h-12 w-12 place-items-center rounded-[14px] text-[13px] font-extrabold ${t.solid ? "bg-foreground text-background" : "border-[1.5px] border-foreground text-foreground"}`}
                  >
                    {t.mono}
                  </span>
                  <span className="text-center text-[11px] font-semibold leading-tight">
                    {t.label}
                  </span>
                </button>
              ))}
            </div>
            {flash && (
              <p role="status" className="text-center text-xs text-muted-foreground">
                {flash}
              </p>
            )}
          </div>

          {/* odštevanje */}
          <div className="mt-6 flex items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-foreground px-[18px] py-4">
            <div className="flex flex-col gap-[3px]">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em]">
                Nove uganke ob 5:00
              </span>
              <span className="text-[13px] text-muted-foreground">Vidimo se jutri zjutraj.</span>
            </div>
            <span className="font-serif text-2xl font-black leading-none tabular-nums">
              {ms === null ? "--:--:--" : formatCountdown(ms)}
            </span>
          </div>

          <button
            onClick={onClose}
            className="mt-4 w-full rounded-[10px] border-[1.5px] border-foreground p-3.5 text-[15px] font-bold"
          >
            Na naslovnico
          </button>
        </div>
      </div>

      <style>{`
        @keyframes t5up { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        .share-story { background: #0B0D12; color: #FFFFFF; } [data-theme="dark"] .share-story, .dark .share-story { outline: 1px solid var(--border); }
      `}</style>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(body, document.body);
}
