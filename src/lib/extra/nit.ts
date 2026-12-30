import { normText } from "./text";
// Rdeča nit: pet besed, ena skupna povezava.
export interface NitPuzzle {
  words: string[];
  answer: string;
  /** Koreni, ki potrdijo odgovor (brez šumnikov). */
  keys: string[];
  /** Vabe: koreni in odziv, ki igralca obrne stran od napačne sledi. */
  decoys: { keys: string[]; reply: string }[];
}
export interface NitState {
  open: number;
  miss: number;
  guesses: string[];
  won: boolean;
}
export const NIT_LIVES = 5;
export const initialNit = (): NitState => ({ open: 1, miss: 0, guesses: [], won: false });

export type NitOutcome = {
  state: NitState;
  over: boolean;
  reply: string;
  kind: "won" | "near" | "bad" | "repeat";
};
const has = (guess: string, keys: string[]) => keys.some((k) => guess.includes(normText(k)));

export function guessNit(p: NitPuzzle, s: NitState, raw: string): NitOutcome | null {
  const guess = raw.trim(),
    n = normText(guess);
  if (!n) return null;
  if (s.guesses.some((g) => normText(g) === n))
    return { state: s, over: false, reply: "To si že poskusil.", kind: "repeat" };
  if (has(n, p.keys))
    return {
      state: { ...s, guesses: [...s.guesses, guess], won: true },
      over: true,
      reply: "",
      kind: "won",
    };
  const decoy = p.decoys.find((d) => has(n, d.keys));
  const open = Math.min(p.words.length, s.open + 1),
    miss = s.miss + 1;
  const reply = `${decoy ? decoy.reply : "Ne."}${open > s.open ? " Tu je nova beseda." : ""}`;
  return {
    state: { ...s, open, miss, guesses: [...s.guesses, guess] },
    over: miss >= NIT_LIVES,
    reply,
    kind: decoy ? "near" : "bad",
  };
}
export function hintNit(p: NitPuzzle, s: NitState): NitState | null {
  // Zadnjega poskusa namig ne porabi, sicer bi sam končal igro.
  if (s.open >= p.words.length || s.miss >= NIT_LIVES - 1) return null;
  return { ...s, open: s.open + 1, miss: s.miss + 1 };
}
export function isNitPuzzle(c: unknown): string | null {
  const p = c as NitPuzzle;
  if (!Array.isArray(p?.words) || p.words.length !== 5 || p.words.some((w) => !w?.trim()))
    return "Potrebnih je pet besed.";
  if (new Set(p.words.map(normText)).size !== 5) return "Besede se ponavljajo.";
  if (!p.answer?.trim()) return "Manjka odgovor.";
  if (!Array.isArray(p.keys) || !p.keys.length || p.keys.some((k) => normText(k).length < 3))
    return "Potreben je vsaj en koren odgovora s tremi črkami.";
  if (!has(normText(p.answer), p.keys)) return "Koreni ne potrdijo zapisanega odgovora.";
  if (!Array.isArray(p.decoys)) return "Vabe niso v pravi obliki.";
  for (const d of p.decoys) {
    if (!d.keys?.length || !d.reply?.trim()) return "Vsaka vaba potrebuje koren in odziv.";
    if (has(normText(p.answer), d.keys)) return "Vaba se ujema s pravilnim odgovorom.";
  }
  return null;
}
