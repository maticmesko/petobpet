import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BrandBars } from "@/components/BrandBars";
import { trackStreakEvent } from "@/lib/streak-client";

interface Toast {
  id: number;
  eyebrow?: string;
  line: string;
  sub?: string;
  ms: number;
}

function dniLabel(n: number) {
  return n === 1 ? "1 DAN" : `${n} DNI`;
}

let seq = 0;

const CONFETTI_KEYS = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;

/** Zelo subtilni konfeti v barvah znamke — kot pri 5/5 animaciji. */
function MilestoneConfetti() {
  const pieces = Array.from({ length: 18 }, (_, i) => {
    const rnd = (n: number) => ((Math.sin((i + 1) * n) + 1) / 2);
    return {
      key: i,
      left: 8 + rnd(12.9898) * 84,
      top: 12 + rnd(4.1414) * 60,
      dx: (rnd(7.233) - 0.5) * 90,
      dy: 90 + rnd(3.77) * 140,
      rot: (rnd(9.11) - 0.5) * 320,
      delay: rnd(2.31) * 420,
      color: CONFETTI_KEYS[i % 5],
      w: rnd(5.55) > 0.5 ? 6 : 4,
    };
  });
  return (
    <div className="pointer-events-none absolute inset-0 motion-reduce:hidden" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.key}
          className="absolute animate-[t5confetti_2200ms_ease-out_forwards]"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: `${p.w}px`,
            height: "2px",
            opacity: 0,
            background: `var(--${p.color})`,
            animationDelay: `${p.delay}ms`,
            ["--dx" as string]: `${p.dx}px`,
            ["--dy" as string]: `${p.dy}px`,
            ["--rot" as string]: `${p.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}


/**
 * Diskretna povratna informacija o dnevnem NIZU — fixed toasti, mejniki in
 * enkratni predlog za shranjevanje niza (anonimni uporabnik).
 */
export function StreakToaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [milestone, setMilestone] = useState<number | null>(null);
  const [savePrompt, setSavePrompt] = useState(false);

  function push(t: Omit<Toast, "id">) {
    const id = ++seq;
    setToasts((list) => [...list, { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), t.ms);
  }

  useEffect(() => {
    async function onStreak(e: Event) {
      const d = (e as CustomEvent).detail as {
        outcome: string;
        current: number;
        pauseAwarded: boolean;
        milestone: number | null;
      };
      if (d.outcome === "continued") {
        push({ line: `NIZ SE NADALJUJE · ${dniLabel(d.current)}`, ms: 1800 });
        trackStreakEvent("streak_continued", { current: d.current });
      } else if (d.outcome === "paused") {
        push({
          eyebrow: "Včeraj te ni bilo? Nič hudega.",
          line: `NIZ OSTAJA · ${dniLabel(d.current)}`,
          ms: 2500,
        });
        trackStreakEvent("streak_pause_used", { current: d.current });
      } else if (d.outcome === "repaired") {
        push({
          eyebrow: "Lepo, da si nazaj.",
          line: `NIZ JE OBNOVLJEN · ${dniLabel(d.current)}`,
          ms: 2500,
        });
        trackStreakEvent("streak_repaired", { current: d.current });
      } else if (d.outcome === "restarted") {
        push({
          eyebrow: "Lepo, da si nazaj.",
          line: `NOV NIZ · ${dniLabel(d.current)}`,
          ms: 2500,
        });
        trackStreakEvent("streak_restarted", { current: d.current });
      }

      if (d.pauseAwarded) {
        setTimeout(
          () =>
            push({
              line: "Premor je shranjen.",
              sub: "Tvoj niz prenese en prost dan.",
              ms: 2500,
            }),
          d.outcome === "continued" ? 1900 : 2600,
        );
        trackStreakEvent("streak_pause_awarded", { current: d.current });
      }

      if (d.milestone) {
        setTimeout(() => {
          setMilestone(d.milestone);
          setTimeout(() => setMilestone(null), 2500);
        }, 800);
        trackStreakEvent("streak_milestone_reached", { current: d.current });
      }

      // Anonimni uporabnik z nizom 3 — enkratna diskretna ponudba shranjevanja.
      if (d.current === 3) {
        try {
          if (window.localStorage.getItem("t5:streakSavePrompt")) return;
          const { supabase } = await import("@/integrations/supabase/client");
          const { data } = await supabase.auth.getSession();
          if (data.session) return;
          window.localStorage.setItem("t5:streakSavePrompt", "1");
          setTimeout(() => {
            setSavePrompt(true);
            trackStreakEvent("streak_save_prompt_shown", { current: d.current });
          }, 3200);
        } catch {
          /* ignore */
        }
      }
    }
    window.addEventListener("top5:streak", onStreak as EventListener);

    // Demo predogled: ?streakPreview=1 (ali =25 za mejnik) — samo dev/admin.
    let demoTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      const raw = new URLSearchParams(window.location.search).get("streakPreview");
      const isAdmin = !!window.localStorage.getItem("top5-admin-token");
      if (raw && (import.meta.env.DEV || isAdmin)) {
        const n = Number(raw) > 1 ? Number(raw) : 5;
        demoTimer = setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent("top5:streak", {
              detail: {
                outcome: "continued",
                current: n,
                pauseAwarded: n % 5 === 0,
                milestone: [5, 10, 25, 50, 100, 365].includes(n) ? n : null,
              },
            }),
          );
        }, 1200);
      }
    } catch {
      /* ignore */
    }

    return () => {
      window.removeEventListener("top5:streak", onStreak as EventListener);
      if (demoTimer) clearTimeout(demoTimer);
    };
  }, []);

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-5"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="motion-safe:animate-[t5fade_180ms_ease-out] max-w-sm border border-foreground bg-background px-4 py-2.5 text-center shadow-sm"
          >
            {t.eyebrow && (
              <div className="font-serif text-sm text-foreground">{t.eyebrow}</div>
            )}
            <div className="eyebrow text-foreground">{t.line}</div>
            {t.sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{t.sub}</div>}
          </div>
        ))}
      </div>

      {milestone !== null && (
        <div className="pointer-events-none fixed inset-0 z-[75] flex items-center justify-center overflow-hidden bg-background/85">
          <MilestoneConfetti />
          <div className="motion-safe:animate-[t5fade_260ms_ease-out] relative text-center px-6">
            <div className="font-serif font-bold leading-none text-foreground text-[clamp(72px,28vw,160px)]">
              {milestone}
            </div>
            <div className="mt-6">
              <BrandBars variant="static" size="lg" />
            </div>
            <div className="mt-6 font-serif text-base text-foreground">
              Tvoj {milestone}-dnevni niz je neustavljiv.
            </div>
          </div>
        </div>
      )}


      {savePrompt && (
        <div className="fixed inset-x-0 z-[76] mx-auto max-w-sm px-5"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}>
          <div className="border border-foreground bg-background p-4">
            <div className="eyebrow text-foreground">NIZ · 3 DNI</div>
            <p className="mt-1 font-serif text-sm">Ga želiš varno shraniti tudi za druge naprave?</p>
            <div className="mt-3 flex items-center gap-4">
              <Link
                to="/prijava"
                search={{ next: "/" }}
                onClick={() => {
                  trackStreakEvent("streak_save_prompt_accepted", { current: 3 });
                  setSavePrompt(false);
                }}
                className="eyebrow border-b border-foreground"
              >
                SHRANI NIZ
              </Link>
              <button
                onClick={() => setSavePrompt(false)}
                className="eyebrow text-muted-foreground"
              >
                POZNEJE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
