import { useEffect, useCallback, useRef, useState, type ReactNode } from "react";
import { prepareGameAssets } from "@/lib/game-assets";
import { SolveBurst, SOLVE_BURST_MS } from "@/components/SolveBurst";
import { ResultModal, type CompletionMeta, type ResultInfo } from "@/components/ResultModal";
import { playMissTone, playSolveChime, unlockCelebrationAudio } from "@/lib/celebrationAudio";

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ni podprto */
  }
}

/** Zamik pred modalom, kadar uganka ni bila rešena (predaja / porabljeni poskusi). */
export const UNSOLVED_DELAY_MS = 400;

/**
 * Enoten zaključek igre: animacija kljukice + standardni modal z rezultatom.
 * Vse igre (dnevne in križanke) gredo skozi to komponento, da je zaključek
 * povsod identičen.
 */
export function GameCompletion({
  meta,
  result,
  burst,
  onBurstDone,
  onClose,
}: {
  meta: CompletionMeta;
  result: ResultInfo | null;
  burst: boolean;
  onBurstDone: () => void;
  onClose: () => void;
}) {
  return (
    <>
      {burst && <SolveBurst color={`var(--${meta.color})`} onDone={onBurstDone} />}
      {result && <ResultModal meta={meta} result={result} onClose={onClose} />}
    </>
  );
}

/**
 * Skupna logika zaključka: igra pokliče `finish(result)`, hook pa poskrbi za
 * kljukico ob rešeni uganki in za enoten čas prikaza modala.
 */
export function useCompletion(meta: CompletionMeta): {
  finish: (result: ResultInfo) => void;
  close: () => void;
  result: ResultInfo | null;
  node: ReactNode;
} {
  useEffect(() => {
    if (meta.key !== "odmev") void prepareGameAssets();
  }, [meta.key]);
  // iOS dovoli zvok samo po dotiku: zvok zaključka odklenemo ob prvem dotiku v igri.
  useEffect(() => {
    const unlock = () => unlockCelebrationAudio();
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    return () => window.removeEventListener("pointerdown", unlock, { capture: true });
  }, []);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [burst, setBurst] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastFinish = useRef(0);

  const finish = useCallback((r: ResultInfo) => {
    if (timer.current) clearTimeout(timer.current);
    // Zvok in vibracija samo enkrat na zaključek, tudi če igra pokliče finish dvakrat.
    const now = Date.now();
    const fresh = now - lastFinish.current > 2500;
    lastFinish.current = now;
    if (r.solved) {
      setBurst(true);
      if (fresh) {
        playSolveChime();
        vibrate([30, 40, 30, 40, 80]);
      }
    } else if (fresh) {
      playMissTone();
      vibrate(120);
    }
    timer.current = setTimeout(() => setResult(r), r.solved ? SOLVE_BURST_MS : UNSOLVED_DELAY_MS);
  }, []);

  const close = useCallback(() => setResult(null), []);

  return {
    finish,
    close,
    result,
    node: (
      <GameCompletion
        meta={meta}
        result={result}
        burst={burst}
        onBurstDone={() => setBurst(false)}
        onClose={close}
      />
    ),
  };
}
