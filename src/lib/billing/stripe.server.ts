// Stripe na strežniku: blagajna (Checkout), podpis obvestil, zapis naročnine in portal za upravljanje.
// Brez Stripe SDK: samo fetch in WebCrypto, da teče tudi v »workers« okolju.
// Stolpca paddle_customer_id in paddle_subscription_id v tabeli subscriptions hranita Stripe oznake
// (cus_…, sub_…); imeni sta ostali iz časa, ko je bil ponudnik Paddle.

export type BillingEnv = "sandbox" | "live";
/** Edino mesto z imeni skrivnosti (vpišeš jih v Lovable → Cloud → Secrets). */
const SECRET_KEY = { sandbox: "STRIPE_SECRET_KEY_TEST", live: "STRIPE_SECRET_KEY_LIVE" } as const;
const WEBHOOK_SECRET = {
  sandbox: "STRIPE_WEBHOOK_SECRET_TEST",
  live: "STRIPE_WEBHOOK_SECRET_LIVE",
} as const;
export const webhookSecret = (env: BillingEnv) => process.env[WEBHOOK_SECRET[env]] ?? "";

/** Brezplačni preizkus za ponudbo »trial«. */
export const TRIAL_DAYS = 7;

function form(params: Record<string, string | number | boolean | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") u.append(k, String(v));
  return u.toString();
}

export async function stripe<T>(
  env: BillingEnv,
  method: "GET" | "POST",
  path: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
): Promise<T> {
  // Lovablova povezava s Stripom ključ shrani kot STRIPE_SECRET_KEY; velja za pravo okolje.
  const key =
    process.env[SECRET_KEY[env]] || (env === "live" ? process.env.STRIPE_SECRET_KEY : undefined);
  if (!key) throw new Error("Plačila še niso nastavljena.");
  const body = form(params);
  const res = await fetch(
    `https://api.stripe.com/v1${path}${method === "GET" && body ? `?${body}` : ""}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        "content-type": "application/x-www-form-urlencoded",
        "Stripe-Version": "2024-06-20",
      },
      ...(method === "POST" ? { body } : {}),
    },
  );
  const json = (await res.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null;
  if (!res.ok || !json) throw new Error(json?.error?.message ?? `Stripe ${res.status}`);
  return json;
}

/**
 * Odpre Stripe Checkout za naročnino. Vgrajen (v oknu na 5ob5.si) vrne clientSecret,
 * sicer naslov Stripove strani. Gost (brez računa) vpiše e-pošto pri plačilu; račun
 * naredimo sami po plačilu (guest.server.ts).
 */
export async function createCheckoutSession(a: {
  env: BillingEnv;
  priceId: string;
  couponId?: string;
  userId: string | null;
  email?: string;
  offer: string;
  trial: boolean;
  embedded: boolean;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url?: string; clientSecret?: string }> {
  const s = await stripe<{ id: string; url?: string; client_secret?: string }>(
    a.env,
    "POST",
    "/checkout/sessions",
    {
      mode: "subscription",
      "line_items[0][price]": a.priceId,
      "line_items[0][quantity]": 1,
      ...(a.couponId ? { "discounts[0][coupon]": a.couponId } : {}),
      client_reference_id: a.userId ?? undefined,
      customer_email: a.email,
      locale: "sl",
      // Cena vedno v evrih, brez Stripove pretvorbe valute (+4 %).
      "adaptive_pricing[enabled]": false,
      "metadata[user_id]": a.userId ?? undefined,
      "metadata[offer]": a.offer,
      "subscription_data[metadata][user_id]": a.userId ?? undefined,
      "subscription_data[metadata][offer]": a.offer,
      "subscription_data[metadata][app]": "top5ob5",
      "metadata[app]": "top5ob5",
      ...(a.trial
        ? {
            "subscription_data[trial_period_days]": TRIAL_DAYS,
            payment_method_collection: "always",
          }
        : {}),
      ...(a.embedded
        ? { ui_mode: "embedded", redirect_on_completion: "never" }
        : { success_url: a.successUrl, cancel_url: a.cancelUrl }),
    },
  );
  if (a.embedded ? !s.client_secret : !s.url) throw new Error("Plačila ni bilo mogoče odpreti.");
  return { id: s.id, url: s.url, clientSecret: s.client_secret };
}

const enc = new TextEncoder();
const MAX_AGE_S = 300;

/** Preveri glavo Stripe-Signature (»t=…,v1=…«) nad neobdelanim telesom. */
export async function verifySignature(
  raw: string,
  header: string | null,
  secret: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1] ?? "";
  if (!/^\d+$/.test(t) || Math.abs(nowMs / 1000 - Number(t)) > MAX_AGE_S) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${raw}`)));
  const want = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return parts.some(([k, v]) => {
    if (k !== "v1" || !v || v.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < v.length; i++) diff |= v.charCodeAt(i) ^ want.charCodeAt(i);
    return diff === 0;
  });
}

interface StripeSubscription {
  id: string;
  object: "subscription";
  status: string;
  customer?: string | null;
  metadata?: { user_id?: unknown; offer?: unknown; app?: unknown } | null;
  cancel_at_period_end?: boolean;
  current_period_start?: number;
  current_period_end?: number;
  items?: {
    data?: Array<{
      current_period_start?: number;
      current_period_end?: number;
      price?: { id?: string; product?: string; recurring?: { interval?: string } | null } | null;
    }>;
  };
}
export interface StripeEvent {
  id: string;
  type: string;
  created: number;
  data: { object: StripeSubscription };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const iso = (s?: number) => (s ? new Date(s * 1000).toISOString() : undefined);

/** Zapiše stanje naročnine. Starejša ali ponovljena obvestila ne prepišejo novejšega stanja. */
export async function applySubscriptionEvent(
  e: StripeEvent,
  env: BillingEnv,
): Promise<"saved" | "ignored"> {
  if (
    !e?.type?.startsWith("customer.subscription.") ||
    e.data?.object?.object !== "subscription" ||
    !e.data.object.id
  )
    return "ignored";
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const s = e.data.object;
  // Na istem Stripe računu so tudi naročnine drugih aplikacij (npr. Arkana): te preskočimo.
  if (s.metadata?.app !== "top5ob5") return "ignored";
  const occurred = iso(e.created) ?? new Date().toISOString();
  const { data: old, error } = await sb
    .from("subscriptions")
    .select("user_id, last_event_at, offer")
    .eq("paddle_subscription_id", s.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (old?.last_event_at && Date.parse(old.last_event_at) > Date.parse(occurred)) return "ignored";
  const claimed = s.metadata?.user_id;
  const userId =
    old?.user_id ?? (typeof claimed === "string" && UUID.test(claimed) ? claimed : null);
  if (!userId) {
    console.error("[stripe] naročnina brez uporabnika:", s.id);
    return "ignored";
  }
  const item = s.items?.data?.[0];
  const price = item?.price;
  const offer = s.metadata?.offer;
  const start = s.current_period_start ?? item?.current_period_start;
  const end = s.current_period_end ?? item?.current_period_end;
  const row = {
    user_id: userId,
    paddle_subscription_id: s.id,
    environment: env,
    status: e.type === "customer.subscription.deleted" ? "canceled" : s.status,
    ...(s.customer ? { paddle_customer_id: s.customer } : {}),
    ...(price?.id
      ? {
          price_id: price.id,
          product_id: price.product ?? null,
          plan: price.recurring?.interval === "year" ? "year" : "month",
        }
      : {}),
    ...(start ? { current_period_start: iso(start) } : {}),
    ...(end ? { current_period_end: iso(end) } : {}),
    offer: old?.offer ?? (typeof offer === "string" ? offer.slice(0, 24) : null),
    cancel_at_period_end: !!s.cancel_at_period_end,
    last_event_at: occurred,
    updated_at: new Date().toISOString(),
  };
  const { error: e2 } = await sb
    .from("subscriptions")
    .upsert(row, { onConflict: "paddle_subscription_id" });
  if (e2) throw new Error(e2.message);
  return "saved";
}

/** Stripe portal: kartica, računi, preklic. */
export async function portalUrl(
  customerId: string,
  env: BillingEnv,
  returnUrl: string,
): Promise<string> {
  const s = await stripe<{ url?: string }>(env, "POST", "/billing_portal/sessions", {
    customer: customerId,
    return_url: returnUrl,
    locale: "sl",
  });
  if (!s.url) throw new Error("Strani za upravljanje naročnine ni bilo mogoče odpreti.");
  return s.url;
}
