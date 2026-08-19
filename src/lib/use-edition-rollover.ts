import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getPuzzleDate, puzzleNumber } from "@/lib/time";
import { pruneOldProgress } from "@/lib/game-progress";

export interface EditionRollover {
  oldNumber: number;
  newNumber: number;
  newDate: string;
}

const PLAYED_KEY = (date: string) => `t5:editionMoment:${date}`;

/**
 * Zazna prehod dnevne izdaje (05:00 Ljubljana), medtem ko je uporabnik na strani.
 * Ob prehodu osveži podatke domače strani in vrne podatke za 5AM moment.
 */
export function useEditionRollover(): {
  rollover: EditionRollover | null;
  clear: () => void;
  triggerDemo: () => void;
  debugButton: boolean;
} {
  const qc = useQueryClient();
  const lastDateRef = useRef<string>(getPuzzleDate());
  const [rollover, setRollover] = useState<EditionRollover | null>(null);

  const trigger = useCallback(
    (oldDate: string, newDate: string) => {
      pruneOldProgress(newDate);
      qc.invalidateQueries({ queryKey: ["daily"] });
      qc.invalidateQueries({ queryKey: ["day-stats"] });
      qc.invalidateQueries({ queryKey: ["optional-visibility"] });
      setRollover({
        oldNumber: puzzleNumber(oldDate),
        newNumber: puzzleNumber(newDate),
        newDate,
      });
    },
    [qc],
  );

  /** Ročno sproži 5AM Moment (demo — brez čakanja do 5:00). */
  const triggerDemo = useCallback(() => {
    const today = getPuzzleDate();
    setRollover({
      oldNumber: Math.max(1, puzzleNumber(today) - 1),
      newNumber: puzzleNumber(today),
      newDate: today,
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
      const now = getPuzzleDate();
      const prev = lastDateRef.current;
      if (now === prev) return;
      lastDateRef.current = now;
      try {
        if (window.localStorage.getItem(PLAYED_KEY(now)) === "1") return;
        window.localStorage.setItem(PLAYED_KEY(now), "1");
      } catch {
        /* ignore */
      }
      trigger(prev, now);
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [trigger]);

  const clear = useCallback(() => setRollover(null), []);
  return { rollover, clear, triggerDemo, debugButton };
}
