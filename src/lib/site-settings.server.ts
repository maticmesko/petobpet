// Server-only: splošne nastavitve strani (trenutno vidnost arhiva).
// Hranimo jih v obstoječi tabeli optional_game_settings pod posebnimi ključi.

const ARCHIVE_KEY = "arhiv";

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Je arhiv preteklih izdaj odprt? Privzeto da. */
export async function isArchiveEnabled(): Promise<boolean> {
  const sb = await adm();
  const { data } = await sb
    .from("optional_game_settings" as never)
    .select("is_visible")
    .eq("game_key", ARCHIVE_KEY)
    .maybeSingle();
  const row = data as unknown as { is_visible?: boolean } | null;
  return row ? row.is_visible !== false : true;
}

export async function setArchiveEnabled(enabled: boolean) {
  const sb = await adm();
  const { error } = await sb
    .from("optional_game_settings" as never)
    .upsert({ game_key: ARCHIVE_KEY, is_visible: enabled, weekdays: [], dates: [] } as never, {
      onConflict: "game_key",
    });
  if (error) throw new Error(error.message);
  return { ok: true as const };
}
