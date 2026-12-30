import { EDITORIAL_KEYS, EXTRA_KEYS } from "@/lib/extra/games";
import { isDailyGame } from "@/lib/game-config";
import { isOfferLive, type PromoConfig } from "@/lib/promo-config";
// Pravila dostopa. Ista koda odloča v brskalniku in na strežniku.

export interface SubscriptionInfo {
  status: string;
  plan: "month" | "year";
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}
/** Ob neuspelem plačilu dostop ostane, dokler ponudnik naročnine ne prekine. */
export function subscriptionActive(
  s: Pick<SubscriptionInfo, "status"> | null | undefined,
): boolean {
  return !!s && ["trialing", "active", "past_due"].includes(s.status);
}
export type Resource = { kind: "game"; key: string; date: string } | { kind: "stats" };

const KNOWN = new Set<string>([...EXTRA_KEYS, ...EDITORIAL_KEYS, "flux", "mini", "midi", "skandi"]);
export function isLocked(
  cfg: PromoConfig,
  subscribed: boolean,
  today: string,
  r: Resource,
): boolean {
  if (!cfg.billing.enabled || subscribed) return false;
  if (isOfferLive(cfg.offers.freeweek, today)) return false;
  if (r.kind === "stats") return cfg.billing.lockStats;
  if (r.date < today && cfg.billing.lockArchive) return true;
  // Današnjih pet je vedno brezplačnih.
  if (isDailyGame(r.key)) return false;
  return KNOWN.has(r.key) && cfg.games[r.key] === "sub";
}
