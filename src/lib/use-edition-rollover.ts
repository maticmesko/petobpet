import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getPuzzleDate, puzzleNumber } from "@/lib/time";
import { pruneOldProgress } from "@/lib/game-progress";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";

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

  // Predogled: ?editionPreview=1 (DEV ali admin)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("editionPreview") !== "1") return;
    const isAdmin = !!window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (!import.meta.env.DEV && !isAdmin) return;
    const today = getPuzzleDate();
    setRollover({
      oldNumber: Math.max(1, puzzleNumber(today) - 1),
      newNumber: puzzleNumber(today),
      newDate: today,
    });
  }, []);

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
  return { rollover, clear };
}
