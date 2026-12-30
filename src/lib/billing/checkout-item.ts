import type { OfferKey, PromoConfig } from "@/lib/promo-config";

/** Kaj gre v košarico: lastna cena ponudbe ali osnovna cena s kuponom. */
export function checkoutItem(
  cfg: PromoConfig,
  offer: OfferKey,
  plan: "year" | "month",
): { priceId: string; discountId?: string } | null {
  const o = cfg.offers[offer],
    b = cfg.offers.osnovno,
    field = plan === "year" ? "yearPriceId" : "monthPriceId";
  const priceId = o[field] || b[field];
  const coupon = (plan === "year" ? o.yearDiscountId : o.monthDiscountId) || o.discountId;
  const anyCoupon = !!(o.discountId || o.yearDiscountId || o.monthDiscountId);
  if (!priceId || (offer !== "osnovno" && offer !== "trial" && !o[field] && !anyCoupon))
    return null;
  return { priceId, ...(coupon ? { discountId: coupon } : {}) };
}
