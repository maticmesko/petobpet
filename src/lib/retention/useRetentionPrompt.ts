/**
 * Hook, ki sestavi kontekst iz obstoječih virov in vrne največ eno akcijo.
 * Vsi retention pozivi v aplikaciji tečejo skozi to eno pot.
 */
import { useEffect, useMemo, useState } from "react";
import { momentsBusy } from "@/lib/moments";
import { useQuery } from "@tanstack/react-query";
import { isRetentionAction, type RetentionAction, type RetentionContext } from "./actions";
import { markCompleted, markDismissed, markShown, pickNextAction } from "./manager";
import { readStreakMirror } from "@/lib/streak-client";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate } from "@/lib/time";
import { DAILY_GAME_ORDER } from "@/lib/game-config";
import { getDailyBundle } from "@/lib/games.functions";
import { getEmailPreferences } from "@/lib/account-email.functions";
import { listMyGroups } from "@/lib/druzbe.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  activeDayCount,
  isStandalone,
  recordActiveDay,
  getInstallPreview,
} from "@/lib/pwa/install-state";
import { track } from "@/lib/analytics/client";
import { pushEnabledLocally, pushSupport, syncSubscription } from "@/lib/notify/push-client";

/** ?retention-preview=SAVE_STREAK|INSTALL_PWA|ENABLE_REMINDER|INVITE_GROUP */
export function getRetentionPreview(): RetentionAction | null {
  if (typeof window === "undefined") return null;
  const v = new URL(window.location.href).searchParams.get("retention-preview");
  return isRetentionAction(v) ? v : null;
}

export interface RetentionPromptApi {
  action: RetentionAction | null;
  preview: boolean;
  dismiss: () => void;
  complete: () => void;
}

export function useRetentionPrompt(): RetentionPromptApi {
  const preview = getRetentionPreview() ?? (getInstallPreview() ? "INSTALL_PWA" : null);
  const [playerId, setPlayerId] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [activeDays, setActiveDays] = useState(0);
  const [decided, setDecided] = useState<RetentionAction | null>(null);
  const [closed, setClosed] = useState(false);
  const date = getPuzzleDate();

  useEffect(() => {
    setPlayerId(getOrCreatePlayer().id);
    setActiveDays(recordActiveDay());
    void syncSubscription();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const sub = supabase.auth.onAuthStateChange((_, s) => setSignedIn(!!s));
    return () => sub.data.subscription.unsubscribe();
  }, []);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
    enabled: !!playerId && !preview,
    staleTime: 60_000,
  });
  const prefs = useQuery({
    queryKey: ["email-prefs"],
    queryFn: () => getEmailPreferences(),
    enabled: signedIn && !preview,
    staleTime: 5 * 60 * 1000,
  });
  const groups = useQuery({
    queryKey: ["my-groups"],
    queryFn: () => listMyGroups(),
    enabled: signedIn && !preview,
    staleTime: 5 * 60 * 1000,
  });

  const ctx: RetentionContext = useMemo(() => {
    const mirror = readStreakMirror();
    const pushAvailable = pushSupport() === "ok";
    const plays = bundle.data && bundle.data.ready ? bundle.data.plays : [];
    const solvedDaily = DAILY_GAME_ORDER.filter((k) =>
      plays.some((p) => p.game === k && p.solved),
    ).length;
    let qualifiedToday = false;
    try {
      qualifiedToday = localStorage.getItem(`t5:streakQualified:${date}`) === "1";
    } catch {
      /* ignore */
    }
    return {
      streak: mirror?.current ?? 0,
      qualifiedToday,
      solvedDaily,
      activeDays,
      standalone: isStandalone(),
      installed: (() => {
        try {
          return localStorage.getItem("t5.pwa.installed.v1") === "1";
        } catch {
          return false;
        }
      })(),
      signedIn,
      // Kjer naprava zmore obvestila, štejejo obvestila; drugje e-pošta.
      pushAvailable,
      remindersEnabled: pushAvailable ? pushEnabledLocally() : prefs.data?.reminders === true,
      groupsCount: groups.data?.length ?? 0,
    };
  }, [bundle.data, activeDays, signedIn, prefs.data, groups.data, date]);

  // Odločitev sprejmemo enkrat (ko so podatki na voljo) in je ne spreminjamo.
  useEffect(() => {
    if (preview || decided || closed) return;
    if (!playerId) return;
    if (signedIn && (prefs.isLoading || groups.isLoading)) return;
    if (bundle.isLoading) return;
    const res = pickNextAction(ctx);
    if (res.action === "NONE") return;
    // Ne prekinjaj uvodnega splasha, 5/5 animacije ali »Slike dneva«.
    let raf = 0;
    const attempt = () => {
      if (
        document.querySelector("[data-splash]") ||
        document.querySelector("[data-daily-visual]") ||
        momentsBusy()
      ) {
        raf = requestAnimationFrame(attempt);
        return;
      }
      markShown(res.action as RetentionAction);
      track("retention_prompt_shown", { action: res.action, reason: res.reason });
      setDecided(res.action as RetentionAction);
    };
    raf = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(raf);
  }, [
    preview,
    decided,
    closed,
    playerId,
    signedIn,
    prefs.isLoading,
    groups.isLoading,
    bundle.isLoading,
    ctx,
  ]);

  const action = preview ?? (closed ? null : decided);

  return {
    action,
    preview: !!preview,
    dismiss: () => {
      if (action && !preview) {
        markDismissed(action);
        track("retention_prompt_dismissed", { action });
      }
      setClosed(true);
    },
    complete: () => {
      if (action && !preview) {
        markCompleted(action);
        track("retention_prompt_completed", { action });
      }
      setClosed(true);
    },
  };
}
