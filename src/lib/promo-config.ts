// Client-safe: promotions, seasonal mode and extra-game access, edited in admin.

export type OfferKey = "osnovno" | "trial" | "nedodi" | "freeweek" | "uvod" | "oglas" | "rojstni" | "sezona";
export type OfferMode = "off" | "auto" | "force";
export type GameAccess = "free" | "sub" | "hidden";

export interface OfferConfig {
  mode: OfferMode;
  label: string;
  badge: string;
  yearPrice: string;
  monthPrice: string;
  from: string | null;
  to: string | null;
  note: string;
}

export interface PromoConfig {
  xmas: OfferMode; // auto = 17. november – 26. december (advent 1.–24. 12.)
  halloween: OfferMode; // auto = 28. oktober – 2. november
  offers: Record<OfferKey, OfferConfig>;
  games: Record<string, GameAccess>;
  /** Advent bonus per day "1".."24": which game and (optional) which puzzle date to load. */
  advent: Record<string, { game: string; date: string | null }>;
}

export const OFFER_KEYS: OfferKey[] = ["osnovno", "trial", "nedodi", "freeweek", "uvod", "oglas", "rojstni", "sezona"];

export const OFFER_TRIGGER: Record<OfferKey, string> = {
  osnovno: "Zaklenjena igra, arhiv, statistika in pasica na naslovnici",
  trial: "Nov igralec ob prvem prikazu naročniškega okna",
  nedodi: "Tretje zaprtje okna, preklic ali konec preizkusa · 24 h",
  freeweek: "Vsi igralci brez naročnine v izbranem obdobju",
  uvod: "Nov igralec, mesečni paket",
  oglas: "Zaklenjena dodatna igra · ena igra za 24 h",
  rojstni: "Teden rojstnega dne ali obletnice prve igre",
  sezona: "Izbrano obdobje (Black Friday, Novo leto …)",
};

const o = (label: string, badge: string, yearPrice: string, monthPrice: string, mode: OfferMode = "off", note = ""): OfferConfig =>
  ({ mode, label, badge, yearPrice, monthPrice, from: null, to: null, note });

export const DEFAULT_PROMO: PromoConfig = {
  xmas: "auto",
  halloween: "auto",
  offers: {
    osnovno: o("Poziv k odklepu", "", "29,99 €", "2,99 €", "auto"),
    trial: o("7 dni brezplačno", "7 dni brezplačno", "29,99 €", "2,99 €"),
    nedodi: o("Ne odidi −70 %", "−70 %", "8,99 €", "0,89 €"),
    freeweek: o("Brezplačni teden", "Teden odprtih vrat", "0 €", "0 €"),
    uvod: o("Prvi mesec 0,99 €", "Prvi mesec 0,99 €", "29,99 €", "0,99 €"),
    oglas: o("Igra za 24 h z oglasom", "", "", ""),
    rojstni: o("Rojstni dan · obletnica", "−50 %", "14,99 €", "1,49 €"),
    sezona: { ...o("Black Friday", "−50 % letno", "14,99 €", "2,99 €"), from: "2026-11-27", to: "2026-11-30" },
  },
  advent: {},
  games: { puscice: "sub", cvetober: "sub", lestvica: "sub", mozaik: "sub", sudoku: "sub", kraljice: "free", flux: "free", mini: "free", midi: "free", skandi: "free" },
};

export function mergePromo(raw: unknown): PromoConfig {
  const r = (raw ?? {}) as Partial<PromoConfig>;
  const offers = { ...DEFAULT_PROMO.offers };
  for (const k of OFFER_KEYS) offers[k] = { ...offers[k], ...(r.offers?.[k] ?? {}) };
  return { xmas: r.xmas ?? DEFAULT_PROMO.xmas, halloween: r.halloween ?? DEFAULT_PROMO.halloween, offers, games: { ...DEFAULT_PROMO.games, ...(r.games ?? {}) }, advent: { ...(r.advent ?? {}) } };
}

function inWindow(c: OfferConfig, today: string) {
  if (c.from && today < c.from) return false;
  if (c.to && today > c.to) return false;
  return true;
}

/** Is an offer live today? force = always; auto = within its date window. */
export function isOfferLive(c: OfferConfig, today: string) {
  return c.mode === "force" || (c.mode === "auto" && inWindow(c, today));
}

export function isXmasLive(cfg: PromoConfig, today: string) {
  if (cfg.xmas === "force") return true;
  if (cfg.xmas === "off") return false;
  const [, m, d] = today.split("-").map(Number);
  return (m === 11 && d >= 17) || (m === 12 && d <= 26);
}

/** Advent day 1–24 for today, or 0 before 1. 12., or 25 after the 24th. */
export function adventDay(today: string): number {
  const [, m, d] = today.split("-").map(Number);
  if (m !== 12) return m === 1 ? 25 : 0;
  return Math.min(25, d);
}

export function isHalloweenLive(cfg: PromoConfig, today: string) {
  if (cfg.halloween === "force") return true;
  if (cfg.halloween === "off") return false;
  const [, m, d] = today.split("-").map(Number);
  return (m === 10 && d >= 28) || (m === 11 && d <= 2);
}

/** Site-wide price offer shown in the subscription sheet (player-specific triggers are not applied yet). */
export function activePriceOffer(cfg: PromoConfig, today: string): OfferConfig {
  for (const k of ["sezona", "uvod", "trial"] as OfferKey[]) {
    if (isOfferLive(cfg.offers[k], today)) return cfg.offers[k];
  }
  return cfg.offers.osnovno;
}
