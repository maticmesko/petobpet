// Javne strežniške funkcije za potisna obvestila. Brez prijave: naprava se
// predstavi s svojo naročnino (endpoint), ki jo pozna samo ta brskalnik.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Push storitve, ki jih brskalniki dejansko uporabljajo. Drugam ne pošiljamo nikoli. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

const endpointSchema = z
  .string()
  .max(1000)
  .refine(isAllowedPushEndpoint, "Neznana storitev za obvestila");
const b64url = z
  .string()
  .min(16)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/);
const prefsSchema = z.object({
  daily: z.boolean(),
  streak: z.boolean(),
  news: z.boolean(),
  winback: z.boolean(),
  time: z.number().int().min(450).max(1260).nullable().optional(),
});

/** Javni VAPID ključ za brskalnik. */
export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  const { getVapidKeys } = await import("./vapid.server");
  const keys = await getVapidKeys();
  return { publicKey: keys.publicKey };
});

/** Shrani (ali osveži) naročnino te naprave. */
export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        playerId: z.string().uuid(),
        endpoint: endpointSchema,
        p256dh: b64url,
        auth: b64url,
        prefs: prefsSchema.optional(),
        userAgent: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("player_id", data.playerId)
      .neq("endpoint", data.endpoint);
    if ((count ?? 0) >= 5) {
      // Stare naprave istega igralca izklopimo, namesto da bi zavrnili novo.
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ enabled: false })
        .eq("player_id", data.playerId);
    }
    const row = {
      player_id: data.playerId,
      endpoint: data.endpoint,
      p256dh: data.p256dh,
      auth: data.auth,
      enabled: true,
      failures: 0,
      user_agent: data.userAgent ?? null,
      updated_at: new Date().toISOString(),
      ...(data.prefs ? { prefs: data.prefs } : {}),
    };
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(row, { onConflict: "endpoint" });
    if (error) throw new Error("Obvestil ni bilo mogoče vklopiti.");
    return { ok: true as const };
  });

/** Nastavitve te naprave + naučena ura (za prikaz v nastavitvah). */
export const getPushSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ endpoint: endpointSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { normalizePrefs, typicalMinute } = await import("./schedule");
    const { data: sub } = await supabaseAdmin
      .from("push_subscriptions")
      .select("player_id, prefs, enabled")
      .eq("endpoint", data.endpoint)
      .maybeSingle();
    if (!sub) return { found: false as const };

    // Prve igre po dnevih v zadnjih 4 tednih.
    const since = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
    const { data: plays } = await supabaseAdmin
      .from("plays")
      .select("puzzle_date, started_at, created_at")
      .eq("player_id", sub.player_id)
      .gte("puzzle_date", since);
    const { localMinute } = await import("./run.server");
    const first = new Map<string, number>();
    for (const p of plays ?? []) {
      const m = localMinute(new Date(p.started_at ?? p.created_at));
      const gm = m < 300 ? m + 1440 : m;
      const prev = first.get(p.puzzle_date);
      if (prev === undefined || gm < prev) first.set(p.puzzle_date, gm);
    }
    const days = first.size;
    return {
      found: true as const,
      enabled: sub.enabled,
      prefs: normalizePrefs(sub.prefs),
      learnedMinute: days ? typicalMinute([...first.values()].map((m) => m % 1440)) : null,
      learnedDays: days,
    };
  });

/** Posodobi izbire te naprave. */
export const updatePushPrefs = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ endpoint: endpointSchema, prefs: prefsSchema }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .update({ prefs: data.prefs, updated_at: new Date().toISOString() })
      .eq("endpoint", data.endpoint);
    if (error) throw new Error("Nastavitev ni bilo mogoče shraniti.");
    return { ok: true as const };
  });

/** Izklopi obvestila na tej napravi. */
export const removePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ endpoint: endpointSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    return { ok: true as const };
  });

/** Pošlje poskusno obvestilo na to napravo (največ 3 na dan). */
export const sendTestPush = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ endpoint: endpointSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getPuzzleDate } = await import("@/lib/time");
    const { data: sub } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, player_id, endpoint, p256dh, auth")
      .eq("endpoint", data.endpoint)
      .maybeSingle();
    if (!sub) throw new Error("Obvestila na tej napravi niso vklopljena.");
    const day = getPuzzleDate();
    const { count } = await supabaseAdmin
      .from("notification_log")
      .select("id", { count: "exact", head: true })
      .eq("player_id", sub.player_id)
      .eq("game_day", day)
      .eq("kind", "test");
    if ((count ?? 0) >= 3) throw new Error("Danes smo poskusili že trikrat. Jutri spet.");

    const { TEST_COPY } = await import("./copy");
    const { sendWebPush } = await import("./webpush");
    const { getVapidKeys, VAPID_SUBJECT } = await import("./vapid.server");
    const { data: log } = await supabaseAdmin
      .from("notification_log")
      .insert({
        player_id: sub.player_id,
        channel: "push",
        kind: "test",
        copy_key: TEST_COPY.key,
        game_day: day,
      })
      .select("id")
      .single();
    const res = await sendWebPush(
      sub,
      {
        title: TEST_COPY.title,
        body: TEST_COPY.body,
        url: TEST_COPY.url,
        tag: "top5ob5-test",
        id: log?.id ?? null,
      },
      await getVapidKeys(),
      { subject: VAPID_SUBJECT, ttl: 600, urgency: "high" },
    );
    if (!res.ok) {
      if (log?.id)
        await supabaseAdmin
          .from("notification_log")
          .update({ status: res.gone ? "gone" : "failed", error: res.error ?? null })
          .eq("id", log.id);
      if (res.gone)
        await supabaseAdmin.from("push_subscriptions").update({ enabled: false }).eq("id", sub.id);
      throw new Error("Obvestila ni bilo mogoče dostaviti. Poskusi znova vklopiti obvestila.");
    }
    return { ok: true as const };
  });
