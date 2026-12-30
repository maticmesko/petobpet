/**
 * React kljukice za sledenje. Ne spreminjajo videza aplikacije.
 */
import { useEffect, useRef, useCallback } from "react";
import { useLocation } from "@tanstack/react-router";
import {
  track,
  markInteraction,
  markScrollDepth,
  addActiveTime,
  noteGameCompletion,
  noteGameStart,
  installAnalytics,
} from "./client";
import { canonicalGameKey } from "./catalog";

/** Ogledi strani ob prehodih v enostranski aplikaciji — brez podvojitev. */
export function usePageviewTracking() {
  const location = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    installAnalytics();
  }, []);

  useEffect(() => {
    const path = location.pathname;
    if (lastPath.current === path) return; // isti pogled se ne šteje dvakrat
    lastPath.current = path;
    track("page_viewed", { path });
    if (path === "/") track("homepage_viewed", {});
    if (path.startsWith("/arhiv")) track("archive_viewed", {});
    if (path.startsWith("/druzb")) track("druzbe_viewed", {});
  }, [location.pathname]);
}

/** Prikaz kartice igre: vsaj 50 % vidno vsaj 1 sekundo. */
export function useCardImpression(gameKey: string, meta: { position: number; isDaily: boolean }) {
  const ref = useRef<HTMLElement | null>(null);
  const reported = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.5 && !reported.current) {
            timer = setTimeout(() => {
              if (reported.current) return;
              reported.current = true;
              track(
                "game_card_impression",
                { position: meta.position, card_is_daily: meta.isDaily },
                { gameKey },
              );
            }, 1000);
          } else if (entry.intersectionRatio < 0.5 && timer) {
            clearTimeout(timer);
            timer = null;
          }
        }
      },
      { threshold: [0, 0.5, 1] },
    );
    observer.observe(el);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [gameKey, meta.position, meta.isDaily]);

  return ref;
}

/** Globina drsenja na naslovnici (25/50/75/100 %). */
export function useScrollDepthTracking(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const reached = new Set<number>();
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const depth =
        scrollable <= 0
          ? 100
          : Math.round(
              ((window.scrollY + window.innerHeight) / document.documentElement.scrollHeight) * 100,
            );
      markScrollDepth(Math.min(100, depth));
      for (const step of [25, 50, 75, 100]) {
        if (depth >= step && !reached.has(step)) {
          reached.add(step);
          track("scroll_depth_reached", { depth: step });
        }
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [enabled]);
}

export interface GameTrackingArgs {
  gameKey: string;
  editionDate: string;
  puzzleId?: string | null;
  puzzleNumber?: number | null;
  isReplay?: boolean;
}

/**
 * Sledenje eni uganki: aktivni čas (samo viden zavihek + dejavnost, premori nad
 * 60 s izključeni), začetek, dejanja, napake, namigi, izstop in zaključek.
 */
export function useGameTracking(args: GameTrackingArgs) {
  const gameKey = canonicalGameKey(args.gameKey) ?? args.gameKey;
  const mode = args.isReplay ? ("replay" as const) : ("canonical" as const);
  const ctx = useRef({
    gameKey,
    editionDate: args.editionDate,
    puzzleId: args.puzzleId ?? null,
    puzzleNumber: args.puzzleNumber ?? null,
    attemptMode: mode,
  });
  ctx.current = {
    gameKey,
    editionDate: args.editionDate,
    puzzleId: args.puzzleId ?? null,
    puzzleNumber: args.puzzleNumber ?? null,
    attemptMode: mode,
  };

  const started = useRef(false);
  const startedAtWall = useRef<number | null>(null);
  const activeMs = useRef(0);
  const lastTick = useRef<number | null>(null);
  const lastInteraction = useRef<number>(Date.now());
  const progressUnits = useRef(0);
  const exited = useRef(false);

  // Merilnik aktivnega časa: 1 s koraki, samo ko je zavihek viden in je bila
  // interakcija v zadnjih 60 s.
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      if (!started.current) {
        lastTick.current = now;
        return;
      }
      const visible = document.visibilityState === "visible";
      const active = now - lastInteraction.current <= 60_000;
      if (visible && active && lastTick.current) {
        activeMs.current += Math.min(2000, now - lastTick.current);
      }
      lastTick.current = now;
    };
    const id = setInterval(tick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && started.current) {
        track("puzzle_paused", { active_ms: Math.round(activeMs.current) }, ctx.current);
      } else if (document.visibilityState === "visible" && started.current) {
        lastInteraction.current = Date.now();
        lastTick.current = Date.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const bump = useCallback(() => {
    lastInteraction.current = Date.now();
  }, []);

  const trackView = useCallback(() => {
    track("puzzle_viewed", {}, ctx.current);
  }, []);

  const trackStart = useCallback(
    (properties: Record<string, unknown> = {}) => {
      if (started.current) return;
      started.current = true;
      startedAtWall.current = Date.now();
      lastTick.current = Date.now();
      bump();
      noteGameStart();
      markInteraction();
      track(mode === "replay" ? "replay_started" : "puzzle_started", properties, ctx.current);
    },
    [bump, mode],
  );

  const trackAction = useCallback(
    (kind: string, properties: Record<string, unknown> = {}) => {
      bump();
      markInteraction();
      if (!started.current) trackStart({ implicit: true });
      track("puzzle_action", { action_kind: kind, ...properties }, ctx.current);
    },
    [bump, trackStart],
  );

  const trackProgress = useCallback(
    (properties: Record<string, unknown> = {}) => {
      bump();
      progressUnits.current += 1;
      track(
        "puzzle_progress",
        {
          progress_units: progressUnits.current,
          active_ms: Math.round(activeMs.current),
          ...properties,
        },
        ctx.current,
      );
    },
    [bump],
  );

  const trackMistake = useCallback(
    (properties: Record<string, unknown> = {}) => {
      bump();
      track(
        "puzzle_mistake",
        { active_ms: Math.round(activeMs.current), ...properties },
        ctx.current,
      );
    },
    [bump],
  );

  const trackHint = useCallback(
    (level: number, properties: Record<string, unknown> = {}) => {
      bump();
      const payload = {
        hint_level: level,
        active_ms: Math.round(activeMs.current),
        time_to_hint_ms: startedAtWall.current ? Date.now() - startedAtWall.current : null,
        ...properties,
      };
      track("hint_requested", payload, ctx.current);
      track("hint_revealed", payload, ctx.current);
    },
    [bump],
  );

  const trackComplete = useCallback((properties: Record<string, unknown> = {}) => {
    noteGameCompletion();
    track(
      "puzzle_completed",
      {
        active_ms: Math.round(activeMs.current),
        wall_ms: startedAtWall.current ? Date.now() - startedAtWall.current : null,
        progress_units: progressUnits.current,
        ...properties,
      },
      ctx.current,
    );
  }, []);

  const trackExit = useCallback((stage: string, properties: Record<string, unknown> = {}) => {
    if (!started.current || exited.current) return;
    exited.current = true;
    const activeSeconds = activeMs.current / 1000;
    track(
      "puzzle_exited",
      {
        exit_stage: stage,
        early_exit: activeSeconds < 30 || progressUnits.current === 0,
        active_ms: Math.round(activeMs.current),
        wall_ms: startedAtWall.current ? Date.now() - startedAtWall.current : null,
        progress_units: progressUnits.current,
        ...properties,
      },
      ctx.current,
    );
  }, []);

  // Aktivni čas seje in izstop ob odhodu s strani igre.
  useEffect(() => {
    return () => {
      addActiveTime(activeMs.current);
      if (started.current && !exited.current) trackExit("unmount");
    };
  }, [trackExit]);

  return {
    trackView,
    trackStart,
    trackAction,
    trackProgress,
    trackMistake,
    trackHint,
    trackComplete,
    trackExit,
    trackResumed: () => track("puzzle_resumed", {}, ctx.current),
    getActiveMs: () => Math.round(activeMs.current),
  };
}
