import { getPuzzleDate } from "@/lib/time";

/**
 * Vrstni red velikih trenutkov na naslovnici:
 * 1. praznovanje 5/5, 2. nagrade (medalja, niz, zamrznitev), 3. vse ostalo
 * (ponudbe, obvestila, shranjevanje niza). Nižji počakajo na višje.
 */
const EVT = "top5:moments";

/** 5/5 je na vrsti, a se še ni zavrtelo. */
export function celebrationPending(date: string = getPuzzleDate()): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      sessionStorage.getItem("t5:celebrate") === date &&
      localStorage.getItem(`t5:celebrationPlayed:${date}`) !== "1"
    );
  } catch {
    return false;
  }
}

/** 5/5 čaka ali se vrti. */
export function celebrationBusy(): boolean {
  if (typeof document === "undefined") return false;
  return celebrationPending() || !!document.querySelector("[data-celebration]");
}

/** Nagrade so na zaslonu ali čakajo na naslovnico. */
export function awardsBusy(): boolean {
  if (typeof window === "undefined") return false;
  if (document.querySelector("[data-award]")) return true;
  try {
    const raw = localStorage.getItem("t5:streakMoment");
    if (!raw) return false;
    const d = JSON.parse(raw) as { edition?: string };
    return d.edition === getPuzzleDate();
  } catch {
    return false;
  }
}

/** Ali lahko pride na vrsto kaj manj pomembnega (ponudba, obvestilo …). */
export function momentsBusy(): boolean {
  return celebrationBusy() || awardsBusy();
}

export function notifyMoments(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT));
}

export function onMoments(cb: () => void): () => void {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
}
