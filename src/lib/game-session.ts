import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Igralna ura, ki teče samo, ko je zavihek viden in igra še ni zaključena.
 *
 * `startedAt` je "virtualni" začetek: ko je stran skrita, se pomakne naprej za
 * čas odsotnosti, zato `Date.now() - startedAt` vedno vrne aktivni čas.
 * Po `freeze()` se čas zamrzne in se ne premika več.
 */
export function useActiveClock(initialElapsedMs = 0) {
  const [startedAt, setStartedAt] = useState(() => Date.now() - Math.max(0, initialElapsedMs));

  const startedAtRef = useRef(startedAt);
  const hiddenAtRef = useRef<number | null>(null);
  const frozenRef = useRef<number | null>(null);

  useEffect(() => {
    startedAtRef.current = startedAt;
  }, [startedAt]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    function onVis() {
      if (frozenRef.current !== null) return;
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current !== null) {
        const delta = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        setStartedAt((s) => s + delta);
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  /** Aktivni čas v ms (zamrznjen, ko je igra končana). */
  const elapsed = useCallback(() => {
    if (frozenRef.current !== null) return frozenRef.current;
    return Math.max(0, Date.now() - startedAtRef.current);
  }, []);

  /** Zamrzni čas ob zaključku igre. Vrne končni aktivni čas. */
  const freeze = useCallback(() => {
    if (frozenRef.current === null) {
      frozenRef.current = Math.max(0, Date.now() - startedAtRef.current);
    }
    return frozenRef.current;
  }, []);

  const reset = useCallback(() => {
    frozenRef.current = null;
    hiddenAtRef.current = null;
    setStartedAt(Date.now());
  }, []);

  return { startedAt, elapsed, freeze, reset, isFrozen: () => frozenRef.current !== null };
}

/** Preprečimo dvojni zapis rezultata (dvojni klik, ponovni render, večkratni callback). */
export function useOnceGuard() {
  const done = useRef(false);
  return useCallback(() => {
    if (done.current) return false;
    done.current = true;
    return true;
  }, []);
}
