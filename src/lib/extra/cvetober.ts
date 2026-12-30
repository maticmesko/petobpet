import { plural } from "./text";
// Cvetober: satovje sedmih črk. Točke določa osnovna oblika, vsaka beseda šteje enkrat.
/** b = redka beseda: prinese točke, ni pa je med besedami, ki jih igra zahteva ali namigne. */
export interface CvetoberWord {
  k: string;
  p: number;
  f: string[];
  b?: boolean;
}
export interface CvetoberPuzzle {
  center: string;
  letters: string[];
  words: CvetoberWord[];
  /** Prave besede, ki ne štejejo. */
  rare: string[];
  max: number;
}
export interface CvetoberState {
  found: { i: number; form: string }[];
  order: string[];
}
export const RANKS: readonly [number, string][] = [
  [0, "Seme"],
  [2, "Kal"],
  [5, "Poganjek"],
  [8, "Brst"],
  [15, "Popek"],
  [25, "Cvet"],
  [40, "Šopek"],
  [50, "Travnik"],
  [70, "Čebelar"],
  [100, "Matica"],
];

export const isPangram = (form: string) => new Set(Array.from(form)).size === 7;
const pointsFor = (p: CvetoberPuzzle, e: { i: number; form: string }) =>
  p.words[e.i].p + (isPangram(e.form) ? 7 : 0);
export const mainCount = (p: CvetoberPuzzle) => p.words.filter((w) => !w.b).length;
export const foundMain = (p: CvetoberPuzzle, s: CvetoberState) =>
  s.found.filter((e) => !p.words[e.i].b).length;
export const pointsOf = (p: CvetoberPuzzle, s: CvetoberState) =>
  s.found.reduce((n, e) => n + pointsFor(p, e), 0);
export function rankOf(p: CvetoberPuzzle, points: number): number {
  const pct = p.max ? (points / p.max) * 100 : 0;
  let r = 0;
  RANKS.forEach(([need], i) => {
    if (pct >= need) r = i;
  });
  return r;
}
export function toNext(p: CvetoberPuzzle, points: number): number {
  const r = rankOf(p, points);
  return r >= RANKS.length - 1
    ? 0
    : Math.max(1, Math.ceil((RANKS[r + 1][0] / 100) * p.max) - points);
}
export const initialCvetober = (p: CvetoberPuzzle): CvetoberState => ({
  found: [],
  order: [...p.letters],
});

export type CvetoberReply = { ok: boolean; text: string; pangram?: boolean };
export function enterWord(
  p: CvetoberPuzzle,
  s: CvetoberState,
  raw: string,
): { state: CvetoberState; reply: CvetoberReply } {
  const w = raw.toLowerCase();
  const no = (text: string) => ({ state: s, reply: { ok: false, text } });
  if (Array.from(w).length < 4) return no("Prekratko: vsaj štiri črke.");
  if (!w.includes(p.center)) return no(`Manjka sredinska črka ${p.center.toUpperCase()}.`);
  const i = p.words.findIndex((x) => x.f.includes(w));
  if (i < 0)
    return no(
      p.rare.includes(w)
        ? "Beseda je prava, a je ni na današnjem seznamu."
        : "Te besede ni na seznamu.",
    );
  const old = s.found.find((e) => e.i === i);
  if (old)
    return no(
      old.form === w
        ? "To besedo že imaš."
        : `To je druga oblika besede »${p.words[i].b ? old.form : p.words[i].k}«. Šteje enkrat.`,
    );
  const e = { i, form: w },
    pts = pointsFor(p, e),
    pangram = isPangram(w),
    rare = !!p.words[i].b;
  return {
    state: { ...s, found: [...s.found, e] },
    reply: {
      ok: true,
      pangram,
      text: `${pangram ? "Pangram! " : rare ? "Redka beseda! " : ""}${rare || w === p.words[i].k ? w : `${w} = ${p.words[i].k}`} · +${pts}`,
    },
  };
}
export function hintCvetober(p: CvetoberPuzzle, s: CvetoberState): string | null {
  const left = p.words.filter((w, i) => !w.b && !s.found.some((e) => e.i === i));
  if (!left.length) return null;
  const w = [...left].sort((a, b) => a.p - b.p)[0];
  const n = Array.from(w.k).length;
  return `Manjka beseda na ${w.k.slice(0, 2).toUpperCase()}, dolga ${plural(n, "črko", "črki", "črke", "črk")}.`;
}
export const wordsLabel = (n: number) => plural(n, "beseda", "besedi", "besede", "besed");
export function isCvetoberPuzzle(c: unknown): string | null {
  const p = c as CvetoberPuzzle;
  const abc = /^[a-zčšž]$/;
  if (
    !abc.test(p?.center ?? "") ||
    !Array.isArray(p.letters) ||
    p.letters.length !== 6 ||
    p.letters.some((l) => !abc.test(l))
  )
    return "Potrebnih je sedem malih črk.";
  const set = new Set([p.center, ...p.letters]);
  if (set.size !== 7) return "Črke se ponavljajo.";
  if (!Array.isArray(p.words) || mainCount(p) < 10) return "Potrebnih je vsaj deset besed.";
  if (!Array.isArray(p.rare)) return "Manjka seznam redkih besed.";
  for (const w of p.words) {
    if (!w.f?.length || !(w.p > 0)) return `Beseda »${w.k}« nima oblik ali točk.`;
    const bad = w.f.find(
      (f) =>
        Array.from(f).length < 4 ||
        !f.includes(p.center) ||
        Array.from(f).some((ch) => !set.has(ch)),
    );
    if (bad) return `Oblika »${bad}« ne ustreza črkam.`;
  }
  const forms = p.words.flatMap((w) => w.f);
  if (new Set(forms).size !== forms.length) return "Ista oblika je pri dveh besedah.";
  if (!p.words.some((w) => !w.b && w.f.some(isPangram))) return "Manjka pangram.";
  if (p.max !== maxPoints(p.words)) return "Najvišje število točk ni pravilno.";
  return null;
}
export const maxPoints = (words: CvetoberWord[]) =>
  words.filter((w) => !w.b).reduce((n, w) => n + w.p + (w.f.some(isPangram) ? 7 : 0), 0);
