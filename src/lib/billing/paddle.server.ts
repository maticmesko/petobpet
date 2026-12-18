// Paddle Billing na strežniku: podpis obvestil, zapis naročnine in stran za upravljanje.
import { createHmac, timingSafeEqual } from "node:crypto";

export type PaddleEnv = "sandbox" | "live";
/** Edino mesto z imeni skrivnosti. Ob vklopu plačil jih uskladi z imeni, ki jih ustvari Lovable. */
const SECRET = { sandbox: "PADDLE_WEBHOOK_SECRET_SANDBOX", live: "PADDLE_WEBHOOK_SECRET_LIVE" } as const;
const API_KEY = { sandbox: "PADDLE_API_KEY_SANDBOX", live: "PADDLE_API_KEY_LIVE" } as const;
const API = { sandbox: "https://sandbox-api.paddle.com", live: "https://api.paddle.com" } as const;
export const webhookSecret = (env: PaddleEnv) => process.env[SECRET[env]] ?? "";

const MAX_AGE_S = 300;
/** Preveri glavo Paddle-Signature (»ts=…;h1=…«) nad neobdelanim telesom. */
export function verifySignature(raw: string, header: string | null, secret: string, nowMs = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = header.split(";").map((p) => p.trim().split("="));
  const ts = parts.find(([k]) => k === "ts")?.[1] ?? "";
  if (!/^\d+$/.test(ts) || Math.abs(nowMs / 1000 - Number(ts)) > MAX_AGE_S) return false;
  const want = createHmac("sha256", secret).update(`${ts}:${raw}`).digest();
  return parts.some(([k, v]) => {
    if (k !== "h1" || !/^[0-9a-f]{64}$/i.test(v ?? "")) return false;
    return timingSafeEqual(Buffer.from(v, "hex"), want);
  });
}

interface PaddleSubscription {
  id: string;
  status: string;
  customer_id?: string | null;
  custom_data?: { user_id?: unknown; offer?: unknown } | null;
  items?: { price?: { id?: string; product_id?: string; billing_cycle?: { interval?: string } | null } | null }[];
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  scheduled_change?: { action?: string } | null;
}
export interface PaddleEvent { event_type: string; occurred_at: string; data: PaddleSubscription }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Zapiše stanje naročnine. Starejša ali ponovljena obvestila ne prepišejo novejšega stanja. */
export async function applySubscriptionEvent(e: PaddleEvent, env: PaddleEnv): Promise<"saved" | "ignored"> {
  if (!e.event_type?.startsWith("subscription.") || !e.data?.id || Number.isNaN(Date.parse(e.occurred_at))) return "ignored";
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const s = e.data;
  const { data: old, error } = await sb.from("subscriptions").select("user_id, last_event_at, offer").eq("paddle_subscription_id", s.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (old?.last_event_at && Date.parse(old.last_event_at) >= Date.parse(e.occurred_at)) return "ignored";
  const claimed = s.custom_data?.user_id;
  const userId = old?.user_id ?? (typeof claimed === "string" && UUID.test(claimed) ? claimed : null);
  if (!userId) { console.error("[paddle] naročnina brez uporabnika:", s.id); return "ignored"; }
  const price = s.items?.[0]?.price;
  const offer = s.custom_data?.offer;
  const row = {
    user_id: userId, paddle_subscription_id: s.id, environment: env, status: s.status,
    ...(s.customer_id ? { paddle_customer_id: s.customer_id } : {}),
    ...(price?.id ? { price_id: price.id, product_id: price.product_id ?? null, plan: price.billing_cycle?.interval === "year" ? "year" : "month" } : {}),
    ...(s.current_billing_period ? { current_period_start: s.current_billing_period.starts_at, current_period_end: s.current_billing_period.ends_at } : {}),
    offer: old?.offer ?? (typeof offer === "string" ? offer.slice(0, 24) : null),
    cancel_at_period_end: s.scheduled_change?.action === "cancel",
    last_event_at: e.occurred_at, updated_at: new Date().toISOString(),
  };
  const { error: e2 } = await sb.from("subscriptions").upsert(row, { onConflict: "paddle_subscription_id" });
  if (e2) throw new Error(e2.message);
  return "saved";
}

export async function portalUrl(customerId: string, env: PaddleEnv): Promise<string> {
  const key = process.env[API_KEY[env]];
  if (!key) throw new Error("Upravljanje naročnine še ni nastavljeno.");
  const res = await fetch(`${API[env]}/customers/${encodeURIComponent(customerId)}/portal-sessions`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: "{}" });
  const body = (await res.json().catch(() => null)) as { data?: { urls?: { general?: { overview?: string } } } } | null;
  const url = body?.data?.urls?.general?.overview;
  if (!res.ok || !url) throw new Error("Strani za upravljanje naročnine ni bilo mogoče odpreti.");
  return url;
}
