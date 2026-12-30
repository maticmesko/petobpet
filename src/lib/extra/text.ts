// Primerjanje vpisanih odgovorov: brez šumnikov, velikih črk in drobnih tipkarskih napak.
export const normText = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(the|a|an|fc|of)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/** »3 besede« ipd.: oblike za 1, 2, 3–4 in ostalo. */
export function plural(n: number, one: string, two: string, few: string, many: string): string {
  const k = Math.abs(n) % 100;
  return `${n} ${k === 1 ? one : k === 2 ? two : k === 3 || k === 4 ? few : many}`;
}
