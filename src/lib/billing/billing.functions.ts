import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SubscriptionInfo } from "./access";

const SITE = "https://5ob5.si";

export const getMySubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SubscriptionInfo | null> => {
    const { loadPromo, subscriptionOf } = await import("./access.server");
    const s = await subscriptionOf(context.userId, (await loadPromo()).billing.environment);
    return s && { status: s.status, plan: s.plan, currentPeriodEnd: s.currentPeriodEnd, cancelAtPeriodEnd: s.cancelAtPeriodEnd };
  });

/** Odpre Stripe Checkout za izbrano ponudbo in paket. */
export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ offer: z.string().max(24), plan: z.enum(["year", "month"]), back: z.string().max(300).regex(/^\/[^/]/).or(z.literal("/")) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { loadPromo } = await import("./access.server");
    const { checkoutItem } = await import("./checkout");
    const cfg = await loadPromo(0);
    if (!cfg.billing.enabled) throw new Error("Naročnina trenutno ni v prodaji.");
    if (!(data.offer in cfg.offers)) throw new Error("Neznana ponudba.");
    const offer = data.offer as keyof typeof cfg.offers;
    const { isOfferLive } = await import("@/lib/promo-config");
    const { getPuzzleDate } = await import("@/lib/time");
    // Akcijo strežnik dovoli le, ko je res aktivna; sicer velja osnovna ponudba.
    if (offer !== "osnovno" && !isOfferLive(cfg.offers[offer], getPuzzleDate())) throw new Error("Ta ponudba ni več na voljo.");
    const item = checkoutItem(cfg, offer, data.plan);
    if (!item) throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { subscriptionActive } = await import("./access");
    const { data: subs, error: subErr } = await supabaseAdmin.from("subscriptions").select("status").eq("user_id", context.userId).eq("environment", cfg.billing.environment);
    if (subErr) throw new Error(subErr.message);
    if ((subs ?? []).some((s) => subscriptionActive(s))) throw new Error("Naročnino že imaš. Upravljaš jo v Moja naročnina.");
    // Brezplačni preizkus in uvodna cena samo za tiste, ki naročnine še niso imeli.
    if ((offer === "trial" || offer === "uvod") && (subs ?? []).length > 0) throw new Error("Ta ponudba je samo za nove naročnike.");
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const { createCheckoutSession } = await import("./stripe.server");
    const sep = data.back.includes("?") ? "&" : "?";
    const url = await createCheckoutSession({
      env: cfg.billing.environment,
      priceId: item.priceId,
      couponId: item.discountId,
      userId: context.userId,
      email: u?.user?.email ?? undefined,
      offer,
      trial: offer === "trial",
      successUrl: `${SITE}${data.back}${sep}narocnina=hvala`,
      cancelUrl: `${SITE}${data.back}`,
    });
    return { url };
  });

/** Povezava do Stripovega portala, kjer naročnik zamenja kartico ali prekliče. */
export const createPortalLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { loadPromo, subscriptionOf } = await import("./access.server");
    const env = (await loadPromo()).billing.environment;
    const s = await subscriptionOf(context.userId, env);
    if (!s?.customerId) throw new Error("Naročnine ni bilo mogoče najti.");
    const { portalUrl } = await import("./stripe.server");
    return { url: await portalUrl(s.customerId, env, `${SITE}/nastavitve`) };
  });

export const getFirstPlayDate = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string }) => z.object({ playerId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ date: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("plays").select("puzzle_date").eq("player_id", data.playerId).order("puzzle_date", { ascending: true }).limit(1).maybeSingle();
    return { date: row?.puzzle_date ?? null };
  });
