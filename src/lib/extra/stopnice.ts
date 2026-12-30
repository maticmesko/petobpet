// Stopnice: veriga štiričrkovnih besed, kjer se sosednji razlikujeta v natanko eni črki.
export interface StopnicePuzzle {
  /** Vrh, pet vmesnih besed v pravilnem vrstnem redu, dno. */
  chain: string[];
  clues: Record<string, string>;
  /** Kaj pomenita vrh in dno skupaj. */
  combo: string;
}
export interface StopniceState {
  order: string[];
  guess: Record<string, string[]>;
  solved: Record<string, "sam" | "razkrito">;
  sel: string;
  reveals: number;
  won: boolean;
}
export const letters = (w: string) => Array.from(w);
export function differsByOne(a: string, b: string): boolean {
  const x = letters(a),
    y = letters(b);
  return x.length === y.length && x.reduce((n, c, i) => n + (c === y[i] ? 0 : 1), 0) === 1;
}
export const ladderHolds = (seq: string[]) =>
  seq.every((w, i) => i === 0 || differsByOne(seq[i - 1], w));
export const middle = (p: StopnicePuzzle) => p.chain.slice(1, -1);
export const fullOrder = (p: StopnicePuzzle, s: StopniceState) => [
  p.chain[0],
  ...s.order,
  p.chain[p.chain.length - 1],
];
export const allSolved = (p: StopnicePuzzle, s: StopniceState) =>
  middle(p).every((w) => s.solved[w]);

/** Premešan vrstni red, ki ni že rešitev. */
export function initialStopnice(
  p: StopnicePuzzle,
  rand: () => number = Math.random,
): StopniceState {
  const words = middle(p);
  let order = [...words];
  for (let tries = 0; tries < 20; tries++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (!ladderHolds([p.chain[0], ...order, p.chain[p.chain.length - 1]])) break;
  }
  order = [...order];
  return {
    order,
    guess: Object.fromEntries(words.map((w) => [w, letters(w).map(() => "")])),
    solved: {},
    sel: order[0],
    reveals: 0,
    won: false,
  };
}
/** Prva prazna črka izbrane besede. */
const nextEmpty = (g: string[]) => g.findIndex((c) => !c);

export function solveWord(
  p: StopnicePuzzle,
  s: StopniceState,
  word: string,
  how: "sam" | "razkrito",
): StopniceState {
  const solved = { ...s.solved, [word]: how };
  const next = s.order.find((w) => !solved[w]) ?? word;
  const out: StopniceState = {
    ...s,
    solved,
    guess: { ...s.guess, [word]: letters(word) },
    sel: next,
  };
  return { ...out, won: allSolved(p, out) && ladderHolds(fullOrder(p, out)) };
}
export function typeLetter(
  p: StopnicePuzzle,
  s: StopniceState,
  ch: string,
): { state: StopniceState; wrong: boolean } {
  const word = s.sel,
    g = [...(s.guess[word] ?? [])];
  const at = nextEmpty(g);
  if (s.solved[word] || at < 0) return { state: s, wrong: false };
  g[at] = ch;
  const state = { ...s, guess: { ...s.guess, [word]: g } };
  if (nextEmpty(g) >= 0) return { state, wrong: false };
  if (g.join("") === word) return { state: solveWord(p, state, word, "sam"), wrong: false };
  return { state, wrong: true };
}
export function clearWord(s: StopniceState): StopniceState {
  return { ...s, guess: { ...s.guess, [s.sel]: s.guess[s.sel].map(() => "") } };
}
export function backspace(s: StopniceState): StopniceState {
  if (s.solved[s.sel]) return s;
  const g = [...s.guess[s.sel]];
  for (let i = g.length - 1; i >= 0; i--)
    if (g[i]) {
      g[i] = "";
      break;
    }
  return { ...s, guess: { ...s.guess, [s.sel]: g } };
}
/** Odkrije prvo črko, ki še ni pravilna; pri razvrščanju premakne eno besedo na pravo mesto. */
export function hintStopnice(p: StopnicePuzzle, s: StopniceState): StopniceState {
  if (!allSolved(p, s)) {
    const word = s.solved[s.sel] ? (s.order.find((w) => !s.solved[w]) as string) : s.sel;
    const target = letters(word),
      g = [...s.guess[word]];
    const at = target.findIndex((c, i) => g[i] !== c);
    if (at < 0) return s;
    const ng = g.map((c, i) => (i < at ? c : i === at ? target[i] : ""));
    const state = { ...s, sel: word, guess: { ...s.guess, [word]: ng } };
    return ng.join("") === word ? solveWord(p, state, word, "sam") : state;
  }
  const right = middle(p),
    i = s.order.findIndex((w, k) => w !== right[k]);
  if (i < 0) return s;
  const order = [...s.order],
    j = order.indexOf(right[i]);
  [order[i], order[j]] = [order[j], order[i]];
  const out = { ...s, order, sel: right[i] };
  return { ...out, won: ladderHolds(fullOrder(p, out)) };
}
export function moveWord(
  p: StopnicePuzzle,
  s: StopniceState,
  word: string,
  dir: -1 | 1,
): StopniceState {
  const i = s.order.indexOf(word),
    j = i + dir;
  if (j < 0 || j >= s.order.length) return s;
  const order = [...s.order];
  [order[i], order[j]] = [order[j], order[i]];
  const out = { ...s, order, sel: word };
  return { ...out, won: allSolved(p, out) && ladderHolds(fullOrder(p, out)) };
}
export function isStopnicePuzzle(c: unknown): string | null {
  const p = c as StopnicePuzzle;
  if (!Array.isArray(p?.chain) || p.chain.length !== 7) return "Veriga mora imeti sedem besed.";
  if (new Set(p.chain).size !== 7) return "Besede v verigi se ponavljajo.";
  const n = letters(p.chain[0]).length;
  if (p.chain.some((w) => letters(w).length !== n || !/^[A-ZČŠŽ]+$/.test(w)))
    return "Vse besede morajo biti enako dolge in z velikimi črkami.";
  if (!ladderHolds(p.chain)) return "Sosednji besedi se morata razlikovati v natanko eni črki.";
  if (middle(p).some((w) => !p.clues?.[w]?.trim())) return "Vsaka vmesna beseda potrebuje namig.";
  if (!p.combo?.trim()) return "Manjka namig za vrh in dno.";
  return null;
}
