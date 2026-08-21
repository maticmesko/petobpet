// Social Studio — strežniška logika: tedenska statistika, arhiv assetov, AI besedila.
const BUCKET = "social-assets";
const SIGNED_TTL = 60 * 60 * 24 * 7;

const MANDATORY = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
const ALL_GAMES = [...MANDATORY, "preklop", "mini", "midi", "skandi"] as const;

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function shiftDay(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type WeeklyStats = {
  from: string;
  to: string;
  players: number;
  attempts: number;
  completions: number;
  fiveOfFive: number;
  perGame: Array<{
    game: string;
    attempts: number;
    solved: number;
    solveRate: number;
    medianMs: number;
  }>;
  hardest: { game: string; solveRate: number } | null;
  easiest: { game: string; solveRate: number } | null;
  peakHour: { hour: number; share: number } | null;
};

/** Tedenska statistika (7 dni do vključno `to`) iz tabele poskusov. */
export async function weeklyStats(to: string): Promise<WeeklyStats> {
  const sb = await adm();
  const from = shiftDay(to, -6);
  const { data } = await sb
    .from("puzzle_attempts")
    .select("game_key, status, active_duration_ms, identity_key, edition_date, started_at")
    .gte("analytics_day", from)
    .lte("analytics_day", to)
    .eq("environment", "production")
    .eq("is_internal", false)
    .eq("is_daily", true)
    .limit(100000);

  const rows = (data ?? []) as Array<{
    game_key: string;
    status: string;
    active_duration_ms: number | null;
    identity_key: string;
    edition_date: string;
    started_at: string;
  }>;

  const perGame = ALL_GAMES.map((g) => {
    const gr = rows.filter((r) => r.game_key === g);
    const solved = gr.filter((r) => r.status === "completed");
    const times = solved
      .map((r) => r.active_duration_ms ?? 0)
      .filter((t) => t > 0)
      .sort((a, b) => a - b);
    return {
      game: g as string,
      attempts: gr.length,
      solved: solved.length,
      solveRate: gr.length ? solved.length / gr.length : 0,
      medianMs: times.length ? (times[Math.floor(times.length / 2)] ?? 0) : 0,
    };
  });

  // 5/5: igralec × izdaja z vsemi petimi obveznimi igrami zaključenimi
  const combo = new Map<string, Set<string>>();
  for (const r of rows) {
    if (r.status !== "completed") continue;
    if (!(MANDATORY as readonly string[]).includes(r.game_key)) continue;
    const key = `${r.identity_key}|${r.edition_date}`;
    const set = combo.get(key) ?? new Set<string>();
    set.add(r.game_key);
    combo.set(key, set);
  }
  const fiveOfFive = [...combo.values()].filter((s) => s.size >= 5).length;

  // najbolj priljubljena ura (ljubljanski čas)
  const hours = new Array(24).fill(0) as number[];
  for (const r of rows) {
    const h = Number(
      new Intl.DateTimeFormat("sl-SI", {
        timeZone: "Europe/Ljubljana",
        hour: "2-digit",
        hour12: false,
      }).format(new Date(r.started_at)),
    );
    if (Number.isFinite(h) && h >= 0 && h < 24) hours[h] = (hours[h] ?? 0) + 1;
  }
  const total = hours.reduce((a, b) => a + b, 0);
  let peakHour: WeeklyStats["peakHour"] = null;
  if (total > 0) {
    let best = 0;
    hours.forEach((v, i) => {
      if (v > (hours[best] ?? 0)) best = i;
    });
    peakHour = { hour: best, share: (hours[best] ?? 0) / total };
  }

  const measured = perGame.filter((g) => g.attempts >= 10);
  const sorted = [...measured].sort((a, b) => a.solveRate - b.solveRate);

  return {
    from,
    to,
    players: new Set(rows.map((r) => r.identity_key)).size,
    attempts: rows.length,
    completions: rows.filter((r) => r.status === "completed").length,
    fiveOfFive,
    perGame,
    hardest: sorted[0] ? { game: sorted[0].game, solveRate: sorted[0].solveRate } : null,
    easiest: sorted.at(-1) ? { game: sorted.at(-1)!.game, solveRate: sorted.at(-1)!.solveRate } : null,
    peakHour,
  };
}

/* ============================== ARHIV ============================== */

export type SocialAssetRow = {
  id: string;
  edition_date: string;
  kind: string;
  game_key: string | null;
  format: string;
  title: string;
  caption_ig: string | null;
  caption_fb: string | null;
  status: string;
  image_path: string | null;
  created_at: string;
};

async function sign(path: string | null) {
  if (!path) return null;
  const sb = await adm();
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
  return data?.signedUrl ?? null;
}

export async function listAssets(limit = 60) {
  const sb = await adm();
  const { data } = await sb
    .from("social_assets" as never)
    .select("*")
    .order("created_at" as never, { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as unknown as SocialAssetRow[];
  return Promise.all(rows.map(async (r) => ({ ...r, url: await sign(r.image_path) })));
}

export async function saveAsset(args: {
  date: string;
  kind: string;
  gameKey?: string | null;
  format: string;
  title: string;
  captionIg?: string | null;
  captionFb?: string | null;
  dataUrl: string;
}) {
  const sb = await adm();
  const m = /^data:image\/png;base64,([\s\S]+)$/.exec(args.dataUrl.trim());
  if (!m) throw new Error("Pričakujem PNG data URL.");
  const bytes = Buffer.from(m[1] ?? "", "base64");
  if (bytes.byteLength > 12 * 1024 * 1024) throw new Error("Slika je prevelika (max 12 MB).");
  const path = `${args.date}/${args.kind}-${args.format}-${Date.now()}.png`;
  const up = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "image/png", upsert: true });
  if (up.error) throw up.error;

  const { error } = await sb.from("social_assets" as never).insert({
    edition_date: args.date,
    kind: args.kind,
    game_key: args.gameKey ?? null,
    format: args.format,
    title: args.title,
    caption_ig: args.captionIg ?? null,
    caption_fb: args.captionFb ?? null,
    image_path: path,
  } as never);
  if (error) throw error;
  return { ok: true as const, path };
}

export async function setAssetStatus(id: string, status: string) {
  const sb = await adm();
  const { error } = await sb.from("social_assets" as never).update({ status } as never).eq("id", id);
  if (error) throw error;
  return { ok: true as const };
}

export async function deleteAsset(id: string) {
  const sb = await adm();
  const { data: row } = await sb
    .from("social_assets" as never)
    .select("image_path")
    .eq("id", id)
    .maybeSingle();
  const path = (row as unknown as { image_path?: string } | null)?.image_path;
  if (path) await sb.storage.from(BUCKET).remove([path]);
  const { error } = await sb.from("social_assets" as never).delete().eq("id", id);
  if (error) throw error;
  return { ok: true as const };
}

/* ============================ AI BESEDILA ============================ */

export async function aiCaptions(args: { brief: string; tone: string; variants: number }) {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("AI ni na voljo (manjka ključ).");
  const prompt = [
    "Si urednik slovenske dnevne uganke Top5 ob 5 (5ob5.si).",
    "Piši v slovenščini, kratko, brez klišejev, brez pretiranih emojijev (največ eden).",
    `Ton: ${args.tone}. Nikoli ne razkrij rešitve uganke.`,
    `Naredi ${args.variants} različic. Vsaka različica: prva vrstica Instagram (do 300 znakov, lahko 2–3 vrstice), druga vrstica "FB:" in Facebook zapis (1–2 stavka).`,
    "Različice loči z vrstico '---'. Brez uvodnega pojasnila.",
    "",
    `Kontekst: ${args.brief}`,
  ].join("\n");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 429) throw new Error("Preveč zahtev. Poskusi znova čez minuto.");
    if (res.status === 402) throw new Error("AI dobropis je porabljen. Dopolni ga v Lovable.");
    throw new Error(`AI napaka (${res.status}). ${text.slice(0, 160)}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = json.choices?.[0]?.message?.content ?? "";
  const variants = content
    .split(/^\s*---\s*$/m)
    .map((block) => {
      const parts = block.split(/^\s*FB:\s*/m);
      return { ig: (parts[0] ?? "").trim(), fb: (parts[1] ?? "").trim() };
    })
    .filter((v) => v.ig.length > 0);
  return { variants };
}
