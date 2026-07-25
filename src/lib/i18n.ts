/** Slovenske množinske oblike za "rešitve". */
export function pluralizeSolutions(n: number): string {
  const abs = Math.abs(n);
  if (abs === 1) return `${n} rešitev`;
  if (abs === 2) return `${n} rešitvi`;
  if (abs === 3 || abs === 4) return `${n} rešitve`;
  return `${n} rešitev`;
}

/** Slovenske množine za "igralci". */
export function pluralizePlayers(n: number): string {
  const abs = Math.abs(n);
  if (abs === 1) return `${n} igralec`;
  if (abs === 2) return `${n} igralca`;
  if (abs === 3 || abs === 4) return `${n} igralci`;
  return `${n} igralcev`;
}

/** Prag pod katerim skrijemo števec (prazno občutje). */
export const HIDE_COUNT_BELOW = 25;
