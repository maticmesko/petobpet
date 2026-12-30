// Nakup brez prijave: igralec plača z e-pošto, račun Top5ob5 naredimo sami.
//
// Varnost: samodejna prijava velja samo za račun, ki ga je ustvaril prav ta nakup,
// samo enkrat in samo kmalu po plačilu. Če e-pošta že pripada obstoječemu računu,
// naročnino pripišemo njemu, prijava pa gre s kodo na e-pošto (sicer bi lahko kdo
// s plačilom in tujo e-pošto vstopil v tuj račun).
import type { User } from "@supabase/supabase-js";
import { applySubscriptionEvent, stripe, type BillingEnv, type StripeEvent } from "./stripe.server";

const LOGIN_WINDOW_S = 2 * 60 * 60;

interface Session {
  id: string;
  status: string;
  mode: string;
  created: number;
  metadata?: { user_id?: string; app?: string } | null;
  customer_details?: { email?: string | null } | null;
  subscription?: StripeEvent["data"]["object"] | string | null;
}

export type LinkResult = {
  userId: string;
  email: string | null;
  created: boolean;
  tokenHash: string | null;
};

async function userByEmail(email: string): Promise<User | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) throw new Error(error?.message ?? "users");
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Poveže zaključen Stripe nakup z računom (ga po potrebi ustvari) in zapiše naročnino. */
export async function linkCheckoutSession(
  sessionId: string,
  env: BillingEnv,
  opts: { login: boolean },
): Promise<LinkResult> {
  const s = await stripe<Session>(
    env,
    "GET",
    `/checkout/sessions/${encodeURIComponent(sessionId)}`,
    { "expand[]": "subscription" },
  );
  if (s.metadata?.app !== "top5ob5" || s.mode !== "subscription" || s.status !== "complete")
    throw new Error("Plačilo še ni potrjeno.");
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");

  let userId = s.metadata?.user_id ?? null;
  const email = s.customer_details?.email?.trim().toLowerCase() ?? null;
  let created = false;
  let user: User | null = null;
  if (!userId) {
    if (!email) throw new Error("Pri plačilu ni e-pošte.");
    user = await userByEmail(email);
    if (!user) {
      const { data, error } = await sb.auth.admin.createUser({
        email,
        email_confirm: true,
        app_metadata: { checkout_session: s.id },
      });
      if (error || !data.user) {
        // Hkratni klic (webhook in brskalnik): račun je medtem nastal.
        user = await userByEmail(email);
        if (!user) throw new Error("Računa ni bilo mogoče ustvariti.");
      } else user = data.user;
    }
    userId = user.id;
    created = user.app_metadata?.checkout_session === s.id;
    const { data: contact } = await sb
      .from("email_contacts")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!contact) await sb.from("email_contacts").insert({ user_id: userId, email });
  }

  const sub = typeof s.subscription === "object" && s.subscription ? s.subscription : null;
  if (sub) {
    if (sub.metadata?.user_id !== userId) {
      await stripe(env, "POST", `/subscriptions/${encodeURIComponent(sub.id)}`, {
        "metadata[user_id]": userId,
      });
    }
    const event: StripeEvent = {
      id: `link_${s.id}`,
      type: "customer.subscription.updated",
      created: Math.floor(Date.now() / 1000),
      data: {
        object: { ...sub, metadata: { ...(sub.metadata ?? {}), user_id: userId, app: "top5ob5" } },
      },
    };
    await applySubscriptionEvent(event, env);
  }

  let tokenHash: string | null = null;
  const fresh = Date.now() / 1000 - s.created < LOGIN_WINDOW_S;
  if (opts.login && created && fresh && user && !user.app_metadata?.checkout_login_used && email) {
    const { data: link, error } = await sb.auth.admin.generateLink({ type: "magiclink", email });
    if (!error && link?.properties?.hashed_token) {
      tokenHash = link.properties.hashed_token;
      await sb.auth.admin.updateUserById(user.id, {
        app_metadata: { ...user.app_metadata, checkout_login_used: true },
      });
    }
  }
  return { userId, email, created, tokenHash };
}
