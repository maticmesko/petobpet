import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getPuzzleDate, puzzleNumber, msUntilNextRelease } from "@/lib/time";
import { pruneOldProgress } from "@/lib/game-progress";

export interface EditionRollover {
  oldNumber: number;
  newNumber: number;
  newDate: string;
  /** Epoch ms trenutka 05:00:00. */
  boundaryAt: number;
}

const PLAYED_KEY = (date: string) => `t5:editionMoment:${date}`;
/** Koliko pred 05:00:00 se zaslon zamegli in pojavi ura. */
const PRE_ROLL_MS = 3000;

function nextDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Zazna prehod dnevne izdaje (05:00 Ljubljana), medtem ko je uporabnik na strani.
 * Overlay se oboroži 3 s prej; podatke osveži točno ob prehodu.
 */
export function useEditionRollover(): {
  rollover: EditionRollover | null;
  clear: () => void;
  triggerDemo: () => void;
  swap: () => void;
  debugButton: boolean;
} {
  const qc = useQueryClient();
  const [rollover, setRollover] = useState<EditionRollover | null>(null);
  const activeRef = useRef(false);

  /** Osveži vse dnevne podatke — kliče se točno ob 05:00:00. */
  const swap = useCallback(() => {
    const today = getPuzzleDate();
    pruneOldProgress(today);
    qc.invalidateQueries({ queryKey: ["daily"] });
    qc.invalidateQueries({ queryKey: ["day-stats"] });
    qc.invalidateQueries({ queryKey: ["optional-visibility"] });
  }, [qc]);

  /** Ročno sproži 5AM Moment (demo — brez čakanja do 5:00). */
  const triggerDemo = useCallback(() => {
    const today = getPuzzleDate();
    activeRef.current = true;
    setRollover({
      oldNumber: Math.max(1, puzzleNumber(today) - 1),
      newNumber: puzzleNumber(today),
      newDate: today,
      boundaryAt: Date.now() + PRE_ROLL_MS,
    });
  }, []);

  // Predogled: ?editionPreview=1 (takoj) ali ?debug5am=1 (gumb za ročni zagon)
  const [debugButton, setDebugButton] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug5am") === "1") setDebugButton(true);
    (window as unknown as { trigger5am?: () => void }).trigger5am = triggerDemo;
    if (params.get("editionPreview") === "1") triggerDemo();
  }, [triggerDemo]);

  useEffect(() => {
    const tick = () => {
      if (activeRef.current) return;
      const ms = msUntilNextRelease();
      if (ms > PRE_ROLL_MS) return;
      const current = getPuzzleDate();
      const upcoming = nextDate(current);
      try {
        if (window.localStorage.getItem(PLAYED_KEY(upcoming)) === "1") return;
        window.localStorage.setItem(PLAYED_KEY(upcoming), "1");
      } catch {
        /* ignore */
      }
      activeRef.current = true;
      setRollover({
        oldNumber: puzzleNumber(current),
        newNumber: puzzleNumber(upcoming),
        newDate: upcoming,
        boundaryAt: Date.now() + ms,
      });
    };
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, []);

  const clear = useCallback(() => {
    activeRef.current = false;
    setRollover(null);
  }, []);
  return { rollover, clear, triggerDemo, swap, debugButton };
}
