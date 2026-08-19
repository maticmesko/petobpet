import { useEffect, useState } from "react";
import { getPuzzleDate, puzzleNumber } from "@/lib/time";

const KEY = "t5:lastEditionSeen";

function prevDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export interface NewEditionStamp {
  /** Ali naj se predvaja "pečat nove izdaje". */
  active: boolean;
  /** Prejšnja številka izdaje (za kontekst). */
  oldNumber: number | null;
}

/**
 * Subtilni "pečat nove izdaje": sproži se samo ob prvem odprtju v novem dnevu
 * in samo, če je bil uporabnik na strani prejšnji dan.
 * Predogled: ?newEditionPreview=1
 */
export function useNewEditionStamp(): NewEditionStamp {
  const [state, setState] = useState<NewEditionStamp>({ active: false, oldNumber: null });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const today = getPuzzleDate();
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(KEY);
      window.localStorage.setItem(KEY, today);
    } catch {
      /* ignore */
    }

    const preview = new URLSearchParams(window.location.search).get("newEditionPreview") === "1";
    const returning = !!stored && stored === prevDate(today);

    if (preview || returning) {
      const base = stored && returning ? stored : prevDate(today);
      const oldNumber = Math.max(1, puzzleNumber(base));
      // Počakaj, da uvodni splash izgine — sicer animacija teče skrita.
      let raf = 0;
      const wait = () => {
        if (document.querySelector("[data-splash]")) {
          raf = requestAnimationFrame(wait);
          return;
        }
        setState({ active: true, oldNumber });
      };
      raf = requestAnimationFrame(wait);
      return () => cancelAnimationFrame(raf);
    }

  }, []);

  return state;
}
