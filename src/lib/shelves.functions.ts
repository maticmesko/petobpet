import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { mergeShelves, type ShelvesConfig } from "./shelves";

const KEY = "shelves";

async function load(): Promise<ShelvesConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_config")
    .select("value")
    .eq("key", KEY)
    .maybeSingle();
  return mergeShelves(data?.value);
}

/** Public: uredniške police in imena ugank (brez zasebnih podatkov). */
export const getShelvesConfig = createServerFn({ method: "GET" }).handler(async () => load());

export const adminGetShelves = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./admin-auth.server");
  await requireAdmin();
  return load();
});

export const adminSaveShelves = createServerFn({ method: "POST" })
  .inputValidator(
    (d: { config: ShelvesConfig }) =>
      z.object({ config: z.any() }).parse(d) as { config: ShelvesConfig },
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const value = mergeShelves(data.config);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_config")
      .upsert(
        { key: KEY, value: value as never, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    return value;
  });
