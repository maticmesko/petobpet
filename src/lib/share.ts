import { DAILY_GAME_ORDER, getGame, type GameKey } from "@/lib/game-config";
import { formatDuration, formatDateGenitive } from "@/lib/time";
import type { DayPlay } from "@/lib/game-flow";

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
      total += p.totalMs;
      lines.push(`${g.name} ✓ ${formatDuration(p.totalMs)}`);
    } else if (p) {
      lines.push(`${g.name} ·`);
    } else {
      lines.push(`${g.name} —`);
    }
  }
  lines.push("");
  lines.push(
    solved === DAILY_GAME_ORDER.length
      ? `Vseh 5/5 · skupaj ${formatDuration(total)}`
      : `${solved}/${DAILY_GAME_ORDER.length} rešenih`,
  );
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
