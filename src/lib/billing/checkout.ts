import type { OfferKey, PromoConfig } from "@/lib/promo-config";
import { startCheckout } from "./billing.functions";
// Nakup: strežnik odpre Stripe Checkout, brskalnik gre na Stripovo stran za plačilo.

/** Kaj gre v košarico: lastna cena ponudbe ali osnovna cena s kuponom. */
export function checkoutItem(cfg: PromoConfig, offer: OfferKey, plan: "year" | "month"): { priceId: string; discountId?: string } | null {
  const o = cfg.offers[offer], b = cfg.offers.osnovno, field = plan === "year" ? "yearPriceId" : "monthPriceId";
  const priceId = o[field] || b[field];
  const coupon = (plan === "year" ? o.yearDiscountId : o.monthDiscountId) || o.discountId;
  const anyCoupon = !!(o.discountId || o.yearDiscountId || o.monthDiscountId);
  if (!priceId || (offer !== "osnovno" && offer !== "trial" && !o[field] && !anyCoupon)) return null;
  return { priceId, ...(coupon ? { discountId: coupon } : {}) };
}

export async function openCheckout(a: { cfg: PromoConfig; offer: OfferKey; plan: "year" | "month" }): Promise<void> {
  if (!checkoutItem(a.cfg, a.offer, a.plan)) throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
  const back = window.location.pathname + window.location.search;
  const { url } = await startCheckout({ data: { offer: a.offer, plan: a.plan, back } });
  window.location.assign(url);
}
