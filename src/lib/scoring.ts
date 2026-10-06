/**
 * Enotna merska enota za vse igre: točke.
 * score = max(400, 1000 − 50·namigi − 1·skupna sekunda)   (rešeno)
 * `durationMs` je skupni čas za lestvico, vključno s 30-sekundnimi kaznimi.
 * Razkrita rešitev = 0 točk.
 */
export const MAX_SCORE = 1000;
export const MIN_SOLVED_SCORE = 400;

export function computeScore(o: {
  solved: boolean;
  gaveUp?: boolean;
  /** Skupni čas za točkovanje (z morebitnimi časovnimi kaznimi). */
  durationMs: number;
  hintsUsed?: number;
}): number {
  if (!o.solved || o.gaveUp) return 0;
  const sec = Math.round(Math.max(0, o.durationMs) / 1000);
  return Math.max(MIN_SOLVED_SCORE, MAX_SCORE - 50 * (o.hintsUsed ?? 0) - sec);
}

/** "1 točka / 2 točki / 3 točke / 5 točk" */
export function pluralizePoints(n: number): string {
  const abs = Math.abs(n) % 100;
  if (abs === 1) return `${n} točka`;
  if (abs === 2) return `${n} točki`;
  if (abs === 3 || abs === 4) return `${n} točke`;
  return `${n} točk`;
}
