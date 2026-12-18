import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SubscriptionInfo } from "./access";

export const getMySubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SubscriptionInfo | null> => {
    const { loadPromo, subscriptionOf } = await import("./access.server");
    const s = await subscriptionOf(context.userId, (await loadPromo()).billing.environment);
    return s && { status: s.status, plan: s.plan, currentPeriodEnd: s.currentPeriodEnd, cancelAtPeriodEnd: s.cancelAtPeriodEnd };
  });

/** Povezava do strani ponudnika, kjer naročnik zamenja kartico ali prekliče. */
export const createPortalLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { loadPromo, subscriptionOf } = await import("./access.server");
    const env = (await loadPromo()).billing.environment;
    const s = await subscriptionOf(context.userId, env);
    if (!s?.customerId) throw new Error("Naročnine ni bilo mogoče najti.");
    const { portalUrl } = await import("./paddle.server");
    return { url: await portalUrl(s.customerId, env) };
  });

export const getFirstPlayDate = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string }) => z.object({ playerId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ date: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("plays").select("puzzle_date").eq("player_id", data.playerId).order("puzzle_date", { ascending: true }).limit(1).maybeSingle();
    return { date: row?.puzzle_date ?? null };
  });
