import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { billingProblems, mergePromo, withReleases, type PromoConfig } from "./promo-config";
import { getPuzzleDate } from "./time";

const KEY = "promo";

async function load(): Promise<PromoConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_config")
    .select("value")
    .eq("key", KEY)
    .maybeSingle();
  return mergePromo(data?.value);
}

/** Public: promotions, seasonal mode and extra-game access (no private data). */
export const getPromoConfig = createServerFn({ method: "GET" }).handler(async () =>
  withReleases(await load(), getPuzzleDate()),
);

export const adminGetPromoConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./admin-auth.server");
  await requireAdmin();
  return load();
});

export const adminSavePromoConfig = createServerFn({ method: "POST" })
  .inputValidator(
    (d: { config: PromoConfig }) =>
      z.object({ config: z.any() }).parse(d) as { config: PromoConfig },
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const value = mergePromo(data.config);
    const missing = value.billing.enabled ? billingProblems(value) : [];
    if (missing.length)
      throw new Error(`Naročnine še ni mogoče vklopiti. Manjka: ${missing.join(", ")}.`);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_config")
      .upsert(
        { key: KEY, value: value as never, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    (await import("./billing/access.server")).forgetPromo();
    return value;
  });
