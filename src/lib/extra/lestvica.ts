import { editDistance, normText } from "./text";
// Lestvica: pet pravilnih odgovorov po vrsti in seznam »skoraj«.
export interface Rung {
  name: string;
  alias?: string[];
  rank?: number;
}
export interface LestvicaPuzzle {
  headline: string;
  question: string;
  source: string;
  top: Rung[];
  near: Rung[];
}
export interface LestvicaState {
  found: boolean[];
  hint: number[];
  lives: number;
  near: number;
  misses: string[];
}
export const LESTVICA_LIVES = 5;
export const initialLestvica = (): LestvicaState => ({
  found: Array(5).fill(false),
  hint: Array(5).fill(0),
  lives: LESTVICA_LIVES,
  near: 0,
  misses: [],
});

const tolerance = (s: string) => (s.length < 5 ? 0 : s.length < 7 ? 1 : s.length < 11 ? 2 : 3);
const names = (r: Rung) => [r.name, ...(r.alias ?? [])].map(normText).filter(Boolean);
export function matches(guess: string, r: Rung): boolean {
  const g = normText(guess);
  return (
    !!g &&
    names(r).some((v) => g === v || editDistance(g, v) <= Math.min(tolerance(v), tolerance(g)))
  );
}
/** Odgovor sme vsebovati ugib, ne obratno: »milan skriniar« ni »AC Milan«. */
function contains(guess: string, r: Rung): boolean {
  const g = normText(guess);
  return (
    g.length >= 5 &&
    names(r).some((v) => v.startsWith(`${g} `) || v.endsWith(` ${g}`) || v.includes(` ${g} `))
  );
}
/** Natančno ujemanje ima prednost pred približnim, da podobni imeni ne zamenjata mest. */
function lookup(guess: string, list: Rung[], skip: (i: number) => boolean): number {
  const g = normText(guess);
  const free = list.map((r, i) => ({ r, i })).filter(({ i }) => !skip(i));
  const exact = free.find(({ r }) => names(r).includes(g));
  if (exact) return exact.i;
  const fuzzy = free
    .filter(({ r }) => matches(guess, r))
    .sort(
      (a, b) =>
        Math.min(...names(a.r).map((v) => editDistance(g, v))) -
        Math.min(...names(b.r).map((v) => editDistance(g, v))),
    );
  if (fuzzy.length) return fuzzy[0].i;
  const partial = free.filter(({ r }) => contains(guess, r));
  return partial.length === 1 ? partial[0].i : -1;
}
export type LestvicaReply = { kind: "good" | "near" | "bad"; text: string };
export function guessLestvica(
  p: LestvicaPuzzle,
  s: LestvicaState,
  raw: string,
): { state: LestvicaState; reply: LestvicaReply; over: boolean } | null {
  const key = normText(raw);
  if (!key) return null;
  const exactNear = p.near.some((r) => names(r).includes(key));
  const hit = exactNear ? -1 : lookup(raw, p.top, (i) => s.found[i]);
  if (hit >= 0) {
    const found = s.found.map((f, i) => f || i === hit);
    return {
      state: { ...s, found },
      reply: { kind: "good", text: `${p.top[hit].name}: ${hit + 1}. mesto.` },
      over: found.every(Boolean),
    };
  }
  if (!exactNear && p.top.some((r, i) => s.found[i] && matches(raw, r)))
    return { state: s, reply: { kind: "bad", text: "To si že našel." }, over: false };
  const seen = s.misses.includes(key);
  const n = lookup(raw, p.near, () => false);
  if (n >= 0) {
    const r = p.near[n];
    return {
      state: seen ? s : { ...s, near: s.near + 1, misses: [...s.misses, key] },
      reply: {
        kind: "near",
        text: `Skoraj. ${r.name} ${r.rank ? `je šele ${r.rank}. mesto.` : "ni med prvimi petimi."}`,
      },
      over: false,
    };
  }
  if (seen) return { state: s, reply: { kind: "bad", text: "To si že poskusil." }, over: false };
  const lives = s.lives - 1;
  const text = lives
    ? `Ne. ${lives === 1 ? "Ostane ti še 1 poskus." : lives === 2 ? "Ostaneta ti še 2 poskusa." : `Ostanejo ti še ${lives} poskusi.`}`
    : "Zmanjkalo je poskusov.";
  return {
    state: { ...s, lives, misses: [...s.misses, key] },
    reply: { kind: "bad", text },
    over: lives === 0,
  };
}
export function hintLestvica(s: LestvicaState): { state: LestvicaState; text: string } | null {
  const i = s.found.findIndex((f, k) => !f && s.hint[k] < 2);
  if (i < 0) return null;
  const hint = s.hint.map((h, k) => (k === i ? h + 1 : h));
  return {
    state: { ...s, hint },
    text: `${i + 1}. mesto: ${hint[i] === 1 ? "toliko črk ima odgovor." : "razkrite so začetnice."}`,
  };
}
export function mask(name: string, level: number): string {
  if (!level) return "— — — — —";
  return name
    .split(" ")
    .map((w) => {
      const c = Array.from(w);
      return level === 1 ? "▪".repeat(c.length) : c[0].toUpperCase() + "▪".repeat(c.length - 1);
    })
    .join(" ");
}
export function isLestvicaPuzzle(c: unknown): string | null {
  const p = c as LestvicaPuzzle;
  if (!p?.headline?.trim() || !p.question?.trim()) return "Manjka naslov ali vprašanje.";
  if (!p.source?.trim()) return "Manjka vir.";
  if (!Array.isArray(p.top) || p.top.length !== 5 || p.top.some((r) => !r?.name?.trim()))
    return "Potrebnih je pet mest.";
  if (!Array.isArray(p.near)) return "Seznam »skoraj« ni v pravi obliki.";
  const all = [...p.top, ...p.near].flatMap((r, i) => names(r).map((n) => [n, i] as const));
  for (const [n, i] of all)
    if (all.some(([m, j]) => m === n && j !== i)) return `»${n}« se pojavi pri dveh odgovorih.`;
  return null;
}
