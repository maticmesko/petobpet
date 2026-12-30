import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { trackStreakEvent } from "@/lib/streak-client";
import { StreakMoment, queueStreakMoment, medalFor } from "@/components/StreakMoment";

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

/**
 * Diskretna povratna informacija o dnevnem NIZU — fixed toasti, mejniki in
 * enkratni predlog za shranjevanje niza (anonimni uporabnik).
 */
export function StreakToaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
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
        longest?: number;
        pauses?: number;
        pauseAwarded: boolean;
        milestone: number | null;
      };
      const base = { current: d.current, longest: d.longest ?? d.current, pauses: d.pauses ?? 0 };
      if (medalFor(d.current) && (d.outcome === "continued" || d.outcome === "repaired")) {
        queueStreakMoment({ kind: "milestone", ...base });
        trackStreakEvent("streak_milestone_reached", { current: d.current });
      } else if (d.outcome === "paused") {
        queueStreakMoment({ kind: "freeze", ...base });
        trackStreakEvent("streak_pause_used", { current: d.current });
      } else if (d.outcome === "restarted" || d.outcome === "repaired") {
        queueStreakMoment({
          kind:
            base.longest > 1 && d.outcome === "restarted"
              ? "back"
              : d.current <= 1
                ? "first"
                : "day",
          ...base,
        });
        trackStreakEvent(d.outcome === "restarted" ? "streak_restarted" : "streak_repaired", {
          current: d.current,
        });
      } else if (d.outcome === "continued") {
        queueStreakMoment({ kind: d.current <= 1 ? "first" : "day", ...base });
        trackStreakEvent("streak_continued", { current: d.current });
      } else if (d.current === 1) {
        queueStreakMoment({ kind: "first", ...base });
      }
      push({ line: `NIZ · ${dniLabel(d.current)}`, ms: 1800 });

      if (d.pauseAwarded) {
        setTimeout(
          () =>
            push({
              line: "Zamrznitev je shranjena.",
              sub: "Tvoj niz prenese en prost dan.",
              ms: 2500,
            }),
          1900,
        );
        trackStreakEvent("streak_pause_awarded", { current: d.current });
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
                outcome:
                  new URLSearchParams(window.location.search).get("streakOutcome") ?? "continued",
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
            {t.eyebrow && <div className="font-serif text-sm text-foreground">{t.eyebrow}</div>}
            <div className="eyebrow text-foreground">{t.line}</div>
            {t.sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{t.sub}</div>}
          </div>
        ))}
      </div>

      <StreakMoment />

      {savePrompt && (
        <div
          className="fixed inset-x-0 z-[76] mx-auto max-w-sm px-5"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}
        >
          <div className="border border-foreground bg-background p-4">
            <div className="eyebrow text-foreground">NIZ · 3 DNI</div>
            <p className="mt-1 font-serif text-sm">
              Ga želiš varno shraniti tudi za druge naprave?
            </p>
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
