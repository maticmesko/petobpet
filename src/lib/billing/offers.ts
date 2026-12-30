import {
  isOfferLive,
  isPurchasable,
  type OfferConfig,
  type OfferKey,
  type PromoConfig,
} from "@/lib/promo-config";
import { formatDayMonthGenitive } from "@/lib/time";
// Katera ponudba velja za igralca in kaj piše v naročniškem oknu. Brez stranskih učinkov.

export interface PlayerFacts {
  /** Prvi obisk na tej napravi. */
  firstSeen: number | null;
  /** Datum prve odigrane uganke. */
  firstPlay: string | null;
  hadSubscription: boolean;
  closes: number;
  /** Začetek ponudbe »Ne odidi«; velja 24 ur. */
  dontgoAt: number | null;
}
export const DAY = 864e5;
export const NO_FACTS: PlayerFacts = {
  firstSeen: null,
  firstPlay: null,
  hadSubscription: false,
  closes: 0,
  dontgoAt: null,
};
export const CLOSES_FOR_DONTGO = 3;

export interface ActiveOffer {
  key: OfferKey;
  offer: OfferConfig;
  until: number | null;
}

/** Ali smo v sedmih dneh od obletnice prve igre (leto dni ali več)? */
export function isAnniversaryWeek(firstPlay: string | null, today: string): boolean {
  if (!firstPlay || Number(today.slice(0, 4)) <= Number(firstPlay.slice(0, 4))) return false;
  const t = Date.parse(`${today}T00:00:00Z`);
  return [0, 1].some((back) => {
    const year = Number(today.slice(0, 4)) - back;
    const diff =
      t -
      Date.parse(
        `${year}-${firstPlay.slice(5) === "02-29" ? "02-28" : firstPlay.slice(5)}T00:00:00Z`,
      );
    return year > Number(firstPlay.slice(0, 4)) && diff >= 0 && diff < 7 * DAY;
  });
}
export function pickOffer(
  cfg: PromoConfig,
  today: string,
  now: number,
  f: PlayerFacts,
): ActiveOffer {
  const can = (k: OfferKey) => isOfferLive(cfg.offers[k], today) && isPurchasable(cfg, k);
  const is = (key: OfferKey, until: number | null = null): ActiveOffer => ({
    key,
    offer: cfg.offers[key],
    until,
  });
  // Sezonska akcija (npr. novoletna) ima prednost pred vsemi drugimi.
  if (can("sezona")) return is("sezona");
  if (can("nedodi") && f.dontgoAt && now - f.dontgoAt < DAY) return is("nedodi", f.dontgoAt + DAY);
  if (can("rojstni") && isAnniversaryWeek(f.firstPlay, today)) return is("rojstni");
  if (can("trial") && !f.hadSubscription) return is("trial");
  if (can("uvod") && !f.hadSubscription && f.firstSeen && now - f.firstSeen < 7 * DAY)
    return is("uvod");
  return is("osnovno");
}
/** Ponudba »Ne odidi« se začne po tretjem zaprtju ali po poteku naročnine, največ enkrat na pol leta. */
export function shouldStartDontgo(
  cfg: PromoConfig,
  today: string,
  now: number,
  f: PlayerFacts,
): boolean {
  if (!isOfferLive(cfg.offers.nedodi, today) || !isPurchasable(cfg, "nedodi")) return false;
  if (f.dontgoAt && now - f.dontgoAt < 180 * DAY) return false;
  return f.hadSubscription || f.closes >= CLOSES_FOR_DONTGO;
}

export type OfferContext =
  | { ctx: "banner" }
  | { ctx: "game"; key: string; name: string }
  | { ctx: "archive" }
  | { ctx: "stats" };
export interface PlanView {
  key: "year" | "month";
  title: string;
  price: string;
  per: string;
  note: string;
  badge?: string;
  strike?: string;
}
export interface SheetView {
  festive?: boolean;
  eyebrow: string;
  title: string;
  body: string;
  stamp?: string;
  steps?: { when: string; what: string }[];
  plans: PlanView[];
  cta: (p: PlanView) => string;
  fine: (p: PlanView) => string;
}

const RENEW = "Naročnina se samodejno podaljša. Prekličeš jo lahko kadarkoli v nastavitvah računa.";
const genitiveDate = (ms: number) =>
  formatDayMonthGenitive(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Ljubljana" }).format(ms),
  );
const longDate = (ms: number) =>
  new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Ljubljana",
  }).format(ms);
export const euro = (s: string) => Number(s.replace(/[^\d,.-]/g, "").replace(",", "."));

/** Sezonska akcija z novoletnim videzom (ime vsebuje »novolet« ali »zaobljub«). */
export const isNewYear = (o: { label: string }) => /novolet|zaobljub/i.test(o.label);

export function sheetView(
  cfg: PromoConfig,
  active: ActiveOffer,
  context: OfferContext,
  now: number,
): SheetView {
  const base = cfg.offers.osnovno,
    o = active.offer;
  const yearly = euro(base.yearPrice),
    monthly = euro(base.monthPrice);
  const saving = yearly > 0 && monthly > 0 ? Math.round((1 - yearly / (monthly * 12)) * 100) : 0;
  const perMonth =
    yearly > 0
      ? `${(yearly / 12).toLocaleString("sl-SI", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € na mesec`
      : "";
  const baseYear: PlanView = {
    key: "year",
    title: "Letno",
    price: base.yearPrice,
    per: "na leto",
    note: saving > 0 ? `${perMonth} · prihraniš ${saving} %` : perMonth,
    badge: "Najugodneje",
  };
  const baseMonth: PlanView = {
    key: "month",
    title: "Mesečno",
    price: base.monthPrice,
    per: "na mesec",
    note: "Prekličeš kadarkoli",
  };
  const ownTitle =
    context.ctx === "game"
      ? `${context.name}: za naročnike`
      : context.ctx === "archive"
        ? "Arhiv je za naročnike"
        : context.ctx === "stats"
          ? "Celotna statistika je za naročnike"
          : null;
  const view: SheetView = {
    eyebrow: "Top5ob5 · Vse igre",
    title: ownTitle ? `${ownTitle}.` : "Odkleni vse igre.",
    body: "Pet ugank dneva ostane brezplačnih. Naročnina odklene vse ostalo:",
    plans: [baseYear, baseMonth],
    cta: (p) => `Naroči se · ${p.price} ${p.per}`,
    fine: () => RENEW,
  };
  if (active.key === "osnovno") return view;
  if (active.key === "trial")
    return {
      ...view,
      eyebrow: ownTitle ?? o.label,
      title: "Preizkusi vse igre en teden brezplačno.",
      body: "Prvih 7 dni ne plačaš ničesar. Odklenejo se vse uganke, tudi zaklenjene, in ni oglasov. Do konca preizkusa prekličeš brez stroškov.",
      steps: [
        { when: "Danes", what: "Odklenemo vse igre, arhiv in celotno statistiko." },
        {
          when: longDate(now + 7 * DAY),
          what: "Zaračunamo izbrani paket. Do tedaj prekličeš brez stroškov.",
        },
      ],
      plans: [
        { ...baseYear, note: `Po preizkusu · ${perMonth}` },
        { ...baseMonth, note: "Po preizkusu · prekličeš kadarkoli" },
      ],
      cta: () => "Začni teden brezplačno",
      fine: (p) =>
        `Danes 0 €. Od ${genitiveDate(now + 7 * DAY)} ${p.price} ${p.per}, dokler ne prekličeš.`,
    };
  const deal = (p: PlanView, price: string, first: string, regular: string): PlanView =>
    price && price !== p.price
      ? {
          ...p,
          price,
          per: first,
          note: o.note || `Nato ${regular}`,
          badge: o.badge || undefined,
          strike: p.price,
        }
      : { ...p, badge: undefined };
  const plans = [
    deal(baseYear, o.yearPrice, "prvo leto", `${base.yearPrice} na leto`),
    deal(baseMonth, o.monthPrice, "prvi mesec", `${base.monthPrice} na mesec`),
  ];
  const copy: Partial<Record<OfferKey, { eyebrow: string; title: string; body: string }>> = {
    nedodi: {
      eyebrow: "Posebna ponudba · 24 ur",
      title: "Rešuj ceneje.",
      body: "Vse uganke, tudi zaklenjene, celoten arhiv in brez oglasov. Ponudba velja samo 24 ur.",
    },
    uvod: {
      eyebrow: "Za nove igralce",
      title: "Začni po nižji ceni.",
      body: "Vse uganke, tudi zaklenjene, celoten arhiv in brez oglasov. Prvi mesec za 0,99 €, prekličeš kadarkoli.",
    },
    rojstni: {
      eyebrow: "Obletnica tvoje prve uganke",
      title: "Vztrajnost se splača.",
      body: "Leto dni rešuješ z nami. V zahvalo dobiš vse uganke, tudi zaklenjene, brez oglasov za pol cene.",
    },
    sezona: isNewYear(o)
      ? {
          eyebrow: "Novoletna zaobljuba 2027",
          title: "Letos treniraj tudi možgane.",
          body: "Vse uganke, tudi zaklenjene, križanke, celoten arhiv in brez oglasov. Letna naročnina je prvo leto za pol cene.",
        }
      : {
          eyebrow: o.label,
          title: o.label,
          body: "Vse uganke, tudi zaklenjene, celoten arhiv in brez oglasov po nižji ceni.",
        },
  };
  const c = copy[active.key] ?? { eyebrow: o.label, title: o.label, body: view.body };
  return {
    ...view,
    festive: active.key === "sezona" && isNewYear(o),
    eyebrow: ownTitle ?? c.eyebrow,
    title: c.title,
    body: c.body,
    stamp: /^[−-]?\d+\s*%/.test(o.badge) ? o.badge.match(/^[−-]?\d+\s*%/)![0] : undefined,
    plans: active.key === "uvod" ? [...plans].reverse() : plans,
    fine: () =>
      "Popust velja za prvo obdobje, nato se naročnina podaljša po redni ceni. Prekličeš jo lahko kadarkoli.",
  };
}
