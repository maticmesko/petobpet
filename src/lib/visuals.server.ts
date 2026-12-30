// Dnevna slika (namesto uredniške misli) — shramba in branje.
const BUCKET = "dnevne-slike";
const SIGNED_TTL = 60 * 60 * 24; // 24 h

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type DailyVisualRow = {
  puzzle_date: string;
  image_url: string;
  alt: string | null;
  caption: string | null;
  occasion: string | null;
};

/** Podpiše pot v zasebnem bucketu (bucket je zasebni, zato signed URL). */
export async function signVisual(path: string): Promise<string | null> {
  const sb = await adm();
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
  return data?.signedUrl ?? null;
}

/** Vrne sliko dneva za dani datum (s podpisano povezavo) ali null. */
export async function fetchDailyVisual(date: string) {
  const sb = await adm();
  const { data: row } = await sb
    .from("daily_visuals" as never)
    .select("*")
    .eq("puzzle_date" as never, date)
    .maybeSingle();
  if (!row) return null;
  const r = row as unknown as DailyVisualRow;
  const url = r.image_url.startsWith("http") ? r.image_url : await signVisual(r.image_url);
  if (!url) return null;
  return {
    date: r.puzzle_date,
    url,
    alt: r.alt,
    caption: r.caption,
    occasion: r.occasion,
  };
}

export async function listDailyVisuals() {
  const sb = await adm();
  const { data } = await sb
    .from("daily_visuals" as never)
    .select("*")
    .order("puzzle_date" as never, { ascending: false });
  const rows = (data ?? []) as unknown as DailyVisualRow[];
  return Promise.all(
    rows.map(async (r) => ({
      date: r.puzzle_date,
      alt: r.alt,
      caption: r.caption,
      occasion: r.occasion,
      url: r.image_url.startsWith("http") ? r.image_url : await signVisual(r.image_url),
    })),
  );
}

/** Naloži sliko iz data URL-ja in poveže z datumom. */
export async function saveDailyVisual(args: {
  date: string;
  dataUrl?: string | null;
  alt?: string | null;
  caption?: string | null;
  occasion?: string | null;
}) {
  const sb = await adm();
  let path: string | null = null;

  if (args.dataUrl) {
    const m = /^data:(image\/(png|jpeg|jpg|webp));base64,([\s\S]+)$/.exec(args.dataUrl.trim());
    if (!m) throw new Error("Nepodprta slika. Uporabi PNG, JPG ali WEBP.");
    const mime = m[1];
    const bytes = Buffer.from(m[3], "base64");
    if (bytes.byteLength > 6 * 1024 * 1024) throw new Error("Slika je prevelika (max 6 MB).");
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    path = `${args.date}-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, bytes, {
      contentType: mime,
      upsert: true,
    });
    if (error) throw error;
  }

  const patch: Record<string, unknown> = {
    puzzle_date: args.date,
    alt: args.alt ?? null,
    caption: args.caption ?? null,
    occasion: args.occasion ?? null,
  };
  if (path) patch.image_url = path;
  else {
    const { data: existing } = await sb
      .from("daily_visuals" as never)
      .select("image_url")
      .eq("puzzle_date" as never, args.date)
      .maybeSingle();
    const cur = (existing as unknown as { image_url?: string } | null)?.image_url;
    if (!cur) throw new Error("Najprej naloži sliko.");
    patch.image_url = cur;
  }

  const { error } = await sb
    .from("daily_visuals" as never)
    .upsert(patch as never, { onConflict: "puzzle_date" } as never);
  if (error) throw error;
  return { ok: true as const };
}

export async function deleteDailyVisual(date: string) {
  const sb = await adm();
  const { data: row } = await sb
    .from("daily_visuals" as never)
    .select("image_url")
    .eq("puzzle_date" as never, date)
    .maybeSingle();
  const path = (row as unknown as { image_url?: string } | null)?.image_url;
  if (path && !path.startsWith("http")) {
    await sb.storage.from(BUCKET).remove([path]);
  }
  const { error } = await sb
    .from("daily_visuals" as never)
    .delete()
    .eq("puzzle_date" as never, date);
  if (error) throw error;
  return { ok: true as const };
}
