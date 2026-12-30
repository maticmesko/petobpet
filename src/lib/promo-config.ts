// Client-safe: promotions, seasonal mode and extra-game access, edited in admin.
import { isReleased } from "@/lib/extra/games";

export type OfferKey =
  "osnovno" | "trial" | "nedodi" | "freeweek" | "uvod" | "oglas" | "rojstni" | "sezona";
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
  /** Cene v Stripu (price_…). Brez njih velja cena osnovne ponudbe s kuponom `discountId` (Stripe coupon). */
  yearPriceId: string;
  monthPriceId: string;
  discountId: string;
  /** Kupon samo za letni oz. mesečni paket; ima prednost pred `discountId`. */
  yearDiscountId?: string;
  monthDiscountId?: string;
}

/** Naročnina. Dokler je `enabled` false, je vse odprto in igralcem ni nikjer omenjena. */
export interface BillingConfig {
  enabled: boolean;
  environment: "sandbox" | "live";
  /** Ni več v uporabi (ostanek Paddla). */
  clientToken: string;
  /** Javni ključ Stripa (pk_live_… / pk_test_…), ni skrivnost. Z njim plačilo teče v oknu na 5ob5.si. */
  publishableKey: string;
  lockArchive: boolean;
  lockStats: boolean;
}

export interface PromoConfig {
  billing: BillingConfig;
  xmas: OfferMode; // auto = 17. november – 26. december (advent 1.–24. 12.)
  halloween: OfferMode; // auto = 28. oktober – 2. november
  offers: Record<OfferKey, OfferConfig>;
  games: Record<string, GameAccess>;
  /** Advent bonus per day "1".."24": which game and (optional) which puzzle date to load. */
  advent: Record<string, { game: string; date: string | null }>;
}

export const OFFER_KEYS: OfferKey[] = [
  "osnovno",
  "trial",
  "nedodi",
  "freeweek",
  "uvod",
  "oglas",
  "rojstni",
  "sezona",
];

export const OFFER_TRIGGER: Record<OfferKey, string> = {
  osnovno: "Zaklenjena igra, arhiv, statistika in pasica na naslovnici",
  trial: "Igralec, ki še ni imel naročnine",
  nedodi: "Po tretjem zaprtju okna ali poteku naročnine · 24 h, enkrat na pol leta",
  freeweek: "Vsi igralci brez naročnine v izbranem obdobju",
  uvod: "Prvih 7 dni po prvem obisku, mesečni paket",
  oglas: "Še ne deluje: potrebuje ponudnika nagradnih oglasov",
  rojstni: "Teden obletnice prve igre",
  sezona: "Izbrano obdobje (Black Friday, Novo leto …)",
};

const o = (
  label: string,
  badge: string,
  yearPrice: string,
  monthPrice: string,
  mode: OfferMode = "off",
  note = "",
): OfferConfig => ({
  mode,
  label,
  badge,
  yearPrice,
  monthPrice,
  from: null,
  to: null,
  note,
  yearPriceId: "",
  monthPriceId: "",
  discountId: "",
});

export const DEFAULT_PROMO: PromoConfig = {
  billing: {
    enabled: false,
    environment: "sandbox",
    clientToken: "",
    publishableKey: "",
    lockArchive: true,
    lockStats: true,
  },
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
    sezona: {
      ...o("Black Friday", "−50 % letno", "14,99 €", "2,99 €"),
      from: "2026-11-27",
      to: "2026-11-30",
    },
  },
  advent: {},
  games: {
    nit: "sub",
    stopnice: "sub",
    sestavljanka: "sub",
    puscice: "sub",
    cvetober: "sub",
    lestvica: "sub",
    mozaik: "sub",
    sudoku: "sub",
    kraljice: "free",
    flux: "free",
    mini: "free",
    midi: "free",
    skandi: "free",
  },
};

export function mergePromo(raw: unknown): PromoConfig {
  const r = (raw ?? {}) as Partial<PromoConfig>;
  const offers = { ...DEFAULT_PROMO.offers };
  for (const k of OFFER_KEYS) offers[k] = { ...offers[k], ...(r.offers?.[k] ?? {}) };
  return {
    billing: { ...DEFAULT_PROMO.billing, ...(r.billing ?? {}) },
    xmas: r.xmas ?? DEFAULT_PROMO.xmas,
    halloween: r.halloween ?? DEFAULT_PROMO.halloween,
    offers,
    games: { ...DEFAULT_PROMO.games, ...(r.games ?? {}) },
    advent: { ...(r.advent ?? {}) },
  };
}

/** Igre, ki še niso izšle, so za igralce skrite ne glede na nastavitev v adminu. */
export function withReleases(cfg: PromoConfig, today: string): PromoConfig {
  const games = Object.fromEntries(
    Object.entries(cfg.games).map(([k, v]) => [k, isReleased(k, today) ? v : "hidden"]),
  ) as PromoConfig["games"];
  return { ...cfg, games };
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

/** Ponudbo je mogoče kupiti, ko ima svoji ceni v Stripu, kupon na osnovno ceno ali je preizkus. */
export function isPurchasable(cfg: PromoConfig, k: OfferKey): boolean {
  const c = cfg.offers[k],
    base = cfg.offers.osnovno;
  if (c.yearPriceId && c.monthPriceId) return true;
  const coupon = !!(c.discountId || c.yearDiscountId || c.monthDiscountId);
  return k !== "osnovno" && (coupon || k === "trial") && !!base.yearPriceId && !!base.monthPriceId;
}
/** Kaj manjka, preden je naročnino mogoče vklopiti; prazen seznam = pripravljeno. */
export function billingProblems(cfg: PromoConfig): string[] {
  const out: string[] = [];
  if (!isPurchasable(cfg, "osnovno")) out.push("letna in mesečna cena osnovne ponudbe (price_…)");
  return out;
}
