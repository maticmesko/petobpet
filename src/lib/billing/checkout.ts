import type { OfferKey, PromoConfig } from "@/lib/promo-config";
import { startCheckout } from "./billing.functions";
// Nakup: strežnik odpre Stripe Checkout, brskalnik gre na Stripovo stran za plačilo.

/** Kaj gre v košarico: lastna cena ponudbe ali osnovna cena s kuponom. */
export function checkoutItem(cfg: PromoConfig, offer: OfferKey, plan: "year" | "month"): { priceId: string; discountId?: string } | null {
  const o = cfg.offers[offer], b = cfg.offers.osnovno, field = plan === "year" ? "yearPriceId" : "monthPriceId";
  const priceId = o[field] || b[field];
  if (!priceId || (offer !== "osnovno" && !o[field] && !o.discountId)) return null;
  return { priceId, ...(o.discountId ? { discountId: o.discountId } : {}) };
}

export async function openCheckout(a: { cfg: PromoConfig; offer: OfferKey; plan: "year" | "month" }): Promise<void> {
  if (!checkoutItem(a.cfg, a.offer, a.plan)) throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
  const back = window.location.pathname + window.location.search;
  const { url } = await startCheckout({ data: { offer: a.offer, plan: a.plan, back } });
  window.location.assign(url);
}
