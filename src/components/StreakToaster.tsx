import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { momentsBusy, onMoments } from "@/lib/moments";
import { trackStreakEvent } from "@/lib/streak-client";
import { StreakMoment, queueStreakMoment, medalFor } from "@/components/StreakMoment";

/**
 * Sprejme dogodke NIZA in jih postavi v vrsto nagrad (StreakMoment), ki se
 * pokažejo po 5/5 ali ob vrnitvi na naslovnico. Enkratni predlog za
 * shranjevanje niza pride šele, ko so nagrade odigrane.
 */
export function StreakToaster() {
  const [savePrompt, setSavePrompt] = useState(false);
  const path = useRouterState({ select: (st) => st.location.pathname });
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const check = () => setCalm(!momentsBusy());
    check();
    return onMoments(check);
  }, [path]);
  const showSave = savePrompt && calm && !path.startsWith("/igra") && !path.startsWith("/admin");
  useEffect(() => {
    if (showSave) trackStreakEvent("streak_save_prompt_shown", { current: 3 });
  }, [showSave]);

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
      const base = {
        current: d.current,
        longest: d.longest ?? d.current,
        pauses: d.pauses ?? 0,
        freezeAwarded: !!d.pauseAwarded,
      };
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
      // Niz in zamrznitev se ne prikažeta med igro: pridejo kot nagrade po 5/5
      // ali ob vrnitvi na naslovnico.
      if (d.pauseAwarded) trackStreakEvent("streak_pause_awarded", { current: d.current });

      // Anonimni uporabnik z nizom 3 — enkratna diskretna ponudba shranjevanja.
      if (d.current === 3) {
        try {
          if (window.localStorage.getItem("t5:streakSavePrompt")) return;
          const { supabase } = await import("@/integrations/supabase/client");
          const { data } = await supabase.auth.getSession();
          if (data.session) return;
          window.localStorage.setItem("t5:streakSavePrompt", "1");
          setSavePrompt(true);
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
      <StreakMoment />

      {showSave && (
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
