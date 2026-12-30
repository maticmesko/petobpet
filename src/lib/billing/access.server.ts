import { getRequest } from "@tanstack/react-start/server";
import { ADVENT_GAMES } from "@/lib/advent";
import { mergePromo, type PromoConfig } from "@/lib/promo-config";
import { getPuzzleDate } from "@/lib/time";
import { isLocked, subscriptionActive, type Resource, type SubscriptionInfo } from "./access";

let cache: { at: number; cfg: PromoConfig } | null = null;
export async function loadPromo(maxAgeMs = 30_000): Promise<PromoConfig> {
  if (cache && Date.now() - cache.at < maxAgeMs) return cache.cfg;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("value")
    .eq("key", "promo")
    .maybeSingle();
  if (error) throw new Error(error.message);
  cache = { at: Date.now(), cfg: mergePromo(data?.value) };
  return cache.cfg;
}
export const forgetPromo = () => {
  cache = null;
};

/** Prijavljeni uporabnik iz glave Authorization ali null. */
export async function optionalUserId(): Promise<string | null> {
  const token = getRequest()
    ?.headers.get("authorization")
    ?.replace(/^Bearer /, "");
  if (!token || token.split(".").length !== 3) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.getClaims(token);
  return error ? null : (data?.claims?.sub ?? null);
}
export async function subscriptionOf(
  userId: string,
  environment: "sandbox" | "live",
): Promise<(SubscriptionInfo & { customerId: string | null }) | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("status, plan, current_period_end, cancel_at_period_end, paddle_customer_id")
    .eq("user_id", userId)
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const row = (data ?? []).find((s) => subscriptionActive(s)) ?? data?.[0];
  return row
    ? {
        status: row.status,
        plan: row.plan as "month" | "year",
        currentPeriodEnd: row.current_period_end,
        cancelAtPeriodEnd: row.cancel_at_period_end,
        customerId: row.paddle_customer_id,
      }
    : null;
}
/** Uganke adventnih okenc ostanejo odprte za vse. */
function isAdventPuzzle(cfg: PromoConfig, key: string, date: string): boolean {
  if (Object.values(cfg.advent).some((s) => s.game === key && (s.date ?? date) === date))
    return true;
  return /^\d{4}-12-(0[1-9]|1\d|2[0-4])$/.test(date) && ADVENT_GAMES.some((g) => g.key === key);
}
/** Paket preteklega dne vsebuje vse dnevne igre hkrati. Odprt ostane, če nanj kaže adventno okence. */
export async function assertArchiveDay(date: string): Promise<void> {
  const cfg = await loadPromo();
  if (Object.values(cfg.advent).some((s) => s.date === date)) return;
  return assertAccess({ kind: "game", key: "povezave", date });
}
export async function assertAccess(r: Resource): Promise<void> {
  const cfg = await loadPromo();
  const today = getPuzzleDate();
  if (!isLocked(cfg, false, today, r)) return;
  if (r.kind === "game" && isAdventPuzzle(cfg, r.key, r.date)) return;
  const userId = await optionalUserId();
  if (userId && subscriptionActive(await subscriptionOf(userId, cfg.billing.environment))) return;
  throw new Error("Ta uganka je za naročnike.");
}
