import { useEffect, useCallback, useRef, useState, type ReactNode } from "react";
import { prepareGameAssets } from "@/lib/game-assets";
import { SolveBurst, SOLVE_BURST_MS } from "@/components/SolveBurst";
import { ResultModal, type CompletionMeta, type ResultInfo } from "@/components/ResultModal";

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
  useEffect(() => { if (meta.key !== "odmev") void prepareGameAssets(); }, [meta.key]);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [burst, setBurst] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback((r: ResultInfo) => {
    if (timer.current) clearTimeout(timer.current);
    if (r.solved) setBurst(true);
    timer.current = setTimeout(
      () => setResult(r),
      r.solved ? SOLVE_BURST_MS : UNSOLVED_DELAY_MS,
    );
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
