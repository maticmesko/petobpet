import { DAILY_GAME_ORDER, getGame, type GameKey } from "@/lib/game-config";
import { formatDateGenitive } from "@/lib/time";
import { computeScore, pluralizePoints } from "@/lib/scoring";
import type { DayPlay } from "@/lib/game-flow";
import { readStreakMirror } from "@/lib/streak-client";

const SITE = "https://petobpet.lovable.app";

/** Sestavi besedilo za deljenje — brez razkritja rešitev. */
export function buildShareText(
  date: string,
  plays: Partial<Record<GameKey, DayPlay>>,
): string {
  const lines: string[] = [];
  lines.push(`Top5ob5 · ${formatDateGenitive(date)}`);
  lines.push("");
  let solved = 0;
  let total = 0;
  for (const key of DAILY_GAME_ORDER) {
    const g = getGame(key)!;
    const p = plays[key];
    if (p?.solved) {
      solved++;
      const score = computeScore({
        solved: true,
        durationMs: Math.max(0, p.totalMs - p.hintsUsed * 30_000),
        hintsUsed: p.hintsUsed,
      });
      total += score;
      lines.push(`${g.name} ✓ ${score}`);
    } else if (p) {
      lines.push(`${g.name} ·`);
    } else {
      lines.push(`${g.name} —`);
    }
  }
  lines.push("");
  lines.push(
    solved === DAILY_GAME_ORDER.length
      ? `Vseh 5/5 · skupaj ${pluralizePoints(total)}`
      : `${solved}/${DAILY_GAME_ORDER.length} rešenih`,
  );
  const streak = readStreakMirror();
  if (streak && streak.current > 0) lines.push(`Niz: ${streak.current} ${streak.current === 1 ? "dan" : "dni"}`);
  lines.push(SITE);
  return lines.join("\n");
}

/** Deljenje z Web Share API, s tihim fallbackom na odložišče. */
export async function shareResult(text: string): Promise<"shared" | "copied" | "failed"> {
  try {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share === "function") {
      await nav.share({ text });
      return "shared";
    }
  } catch (e) {
    // Uporabnik je preklical — ne štejemo za napako.
    if ((e as Error)?.name === "AbortError") return "shared";
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
