// Dnevni NIZ — odjemalski sloj. Kvalifikacija se sproži ob prvem smiselnem
// igralnem dejanju v redni dnevni igri; klic je idempotenten (enkrat na izdajo).
import { qualifyStreak, type StreakResult } from "@/lib/streak.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate } from "@/lib/time";
import { isDailyGame } from "@/lib/game-config";

const MIRROR_KEY = "t5:streak";
const doneEditions = new Set<string>();
let inFlight: Promise<StreakResult | null> | null = null;

export interface StreakMirror {
  current: number;
  longest: number;
  pauses: number;
  totalActiveDays: number;
  edition: string | null;
}

export function readStreakMirror(): StreakMirror | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MIRROR_KEY);
    return raw ? (JSON.parse(raw) as StreakMirror) : null;
  } catch {
    return null;
  }
}

export function writeStreakMirror(m: StreakMirror) {
  try {
    window.localStorage.setItem(MIRROR_KEY, JSON.stringify(m));
    window.dispatchEvent(new CustomEvent("top5:streak-state", { detail: m }));
  } catch {
    /* ignore */
  }
}

function flag(key: string): boolean {
  try {
    if (window.localStorage.getItem(key)) return false;
    window.localStorage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}

/** Analitični dogodek — največ enkrat na izdajo. */
export function trackStreakEvent(event: string, payload: Record<string, unknown>) {
  const edition = getPuzzleDate();
  if (typeof window === "undefined") return;
  if (!flag(`t5:ev:${event}:${edition}`)) return;
  window.dispatchEvent(
    new CustomEvent("top5:analytics", { detail: { event, editionId: edition, ...payload } }),
  );
}

/**
 * Označi smiselno igralno dejanje. Varno ob večkratnih klicih (re-render,
 * dvojni klik, več zavihkov) — strežnik ima unikaten zapis player+edition.
 */
export function markStreakAction(game: string): void {
  if (typeof window === "undefined") return;
  if (!isDailyGame(game)) return; // občasne igre ne vplivajo na NIZ
  const edition = getPuzzleDate();
  const key = `t5:streakQualified:${edition}`;
  if (doneEditions.has(edition) || inFlight) return;
  try {
    if (window.localStorage.getItem(key)) {
      doneEditions.add(edition);
      return;
    }
  } catch {
    /* ignore */
  }
  const player = getOrCreatePlayer();
  if (!player.id) return;

  inFlight = qualifyStreak({ data: { playerId: player.id, game } })
    .then((res) => {
      doneEditions.add(edition);
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
      writeStreakMirror({
        current: res.current,
        longest: res.longest,
        pauses: res.pauses,
        totalActiveDays: res.totalActiveDays,
        edition,
      });
      if (res.changed) {
        trackStreakEvent("streak_qualified", { game, current: res.current, pauses: res.pauses });
        window.dispatchEvent(new CustomEvent("top5:streak", { detail: { ...res, game } }));
      }
      return res;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });
}
