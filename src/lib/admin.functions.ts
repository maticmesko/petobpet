// Admin gate: shared-password session cookie via TanStack useSession.
import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

type AdminSession = { admin?: boolean };

function sessionConfig() {
  const password = process.env.SESSION_SECRET;
  if (!password) throw new Error("SESSION_SECRET not set");
  return {
    password,
    name: "top5-admin",
    maxAge: 60 * 60 * 24 * 30,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  };
}

function passwordMatches(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { password: string }) =>
    z.object({ password: z.string().min(1).max(200) }).parse(data),
  )
  .handler(async ({ data }) => {
    const expected = process.env.SITE_ADMIN_PASSWORD;
    if (!expected) throw new Error("SITE_ADMIN_PASSWORD not set");
    if (!passwordMatches(data.password, expected)) return { ok: false as const };
    const session = await useSession<AdminSession>(sessionConfig());
    await session.update({ admin: true });
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  await session.clear();
  return { ok: true };
});

export const adminStatus = createServerFn({ method: "GET" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  return { authed: Boolean(session.data.admin) };
});

async function requireAdmin() {
  const session = await useSession<AdminSession>(sessionConfig());
  if (!session.data.admin) throw new Error("Unauthorized");
}

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Overview analytics for a given day. */
export const adminOverview = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) =>
    z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: plays } = await sb
      .from("plays")
      .select("game, solved, duration_ms, penalty_ms, hints_used, mistakes, gave_up, player_id")
      .eq("puzzle_date", data.date);
    const rows = plays ?? [];
    const perGame: Record<string, {
      total: number; solved: number; gaveUp: number;
      medianMs: number; avgHints: number; avgMistakes: number;
    }> = {};
    const players = new Set(rows.map((r) => r.player_id));
    for (const g of ["povezave","casovnica","vijuga","flux","planinka"]) {
      const gr = rows.filter((r) => r.game === g);
      const solved = gr.filter((r) => r.solved);
      const times = solved.map((r) => (r.duration_ms ?? 0) + (r.penalty_ms ?? 0)).sort((a,b) => a-b);
      const median = times.length ? times[Math.floor(times.length / 2)] : 0;
      const hints = gr.reduce((a,r) => a + (r.hints_used ?? 0), 0);
      const mist = gr.reduce((a,r) => a + (r.mistakes ?? 0), 0);
      perGame[g] = {
        total: gr.length, solved: solved.length,
        gaveUp: gr.filter((r) => r.gave_up).length,
        medianMs: median,
        avgHints: gr.length ? hints / gr.length : 0,
        avgMistakes: gr.length ? mist / gr.length : 0,
      };
    }
    const { count: totalPlayers } = await sb.from("players").select("*", { count: "exact", head: true });
    return { dailyPlayers: players.size, totalPlayers: totalPlayers ?? 0, perGame };
  });

/** List daily calendar (upcoming N days). */
export const adminListCalendar = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; days: number }) =>
    z.object({ from: z.string(), days: z.number().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: rows } = await sb
      .from("daily_puzzles").select("*")
      .gte("puzzle_date", data.from)
      .order("puzzle_date", { ascending: true })
      .limit(data.days);
    return rows ?? [];
  });

/** Coverage: how many days scheduled ahead, last day, quote coverage. */
export const adminCoverage = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const sb = await adm();
  const today = new Date();
  today.setUTCHours(0,0,0,0);
  const todayStr = today.toISOString().slice(0,10);
  const { data: rows } = await sb
    .from("daily_puzzles").select("puzzle_date, quote_id")
    .gte("puzzle_date", todayStr)
    .order("puzzle_date", { ascending: true });
  const scheduledDates = (rows ?? []).map((r) => r.puzzle_date as string);
  const withQuote = (rows ?? []).filter((r) => r.quote_id).length;
  const last = scheduledDates.length ? scheduledDates[scheduledDates.length - 1] : null;
  // find first gap
  let consecutive = 0;
  const cursor = new Date(today.getTime());
  const set = new Set(scheduledDates);
  while (set.has(cursor.toISOString().slice(0,10))) {
    consecutive++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const { count: quotesCount } = await sb.from("praise_lines").select("*", { count: "exact", head: true });
  return {
    todayStr,
    totalScheduled: scheduledDates.length,
    consecutiveFromToday: consecutive,
    lastScheduled: last,
    withQuote,
    quotesTotal: quotesCount ?? 0,
  };
});

/** Get one day's bundle for editing/preview — bypasses is_published RLS by using service role. */
export const adminGetDaily = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) =>
    z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: daily } = await sb
      .from("daily_puzzles").select("*")
      .eq("puzzle_date", data.date).maybeSingle();
    if (!daily) return { date: data.date, exists: false as const };
    const [povezave, casovnica, wend, flux, zip, quote] = await Promise.all([
      sb.from("connection_groups").select("*").in("id", daily.povezave_group_ids),
      sb.from("timeline_items").select("*").in("id", daily.timeline_item_ids),
      sb.from("wend_puzzles").select("*").eq("id", daily.wend_puzzle_id).maybeSingle(),
      sb.from("flux_boards").select("*").eq("id", daily.flux_board_id).maybeSingle(),
      sb.from("zip_puzzles").select("*").eq("id", daily.zip_puzzle_id).maybeSingle(),
      daily.quote_id
        ? sb.from("praise_lines").select("*").eq("id", daily.quote_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    return {
      date: data.date, exists: true as const, daily,
      povezave: povezave.data ?? [], casovnica: casovnica.data ?? [],
      wend: wend.data, flux: flux.data, zip: zip.data, quote: quote.data,
    };
  });

/** Upsert daily_puzzles. All fields required for new rows; partial for existing. */
export const adminUpsertDaily = createServerFn({ method: "POST" })
  .inputValidator((data: {
    date: string;
    povezave_group_ids?: string[];
    timeline_item_ids?: string[];
    wend_puzzle_id?: string | null;
    flux_board_id?: string | null;
    zip_puzzle_id?: string | null;
    quote_id?: string | null;
  }) => z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    povezave_group_ids: z.array(z.string().uuid()).length(4).optional(),
    timeline_item_ids: z.array(z.string().uuid()).length(5).optional(),
    wend_puzzle_id: z.string().uuid().nullable().optional(),
    flux_board_id: z.string().uuid().nullable().optional(),
    zip_puzzle_id: z.string().uuid().nullable().optional(),
    quote_id: z.string().uuid().nullable().optional(),
  }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: existing } = await sb.from("daily_puzzles").select("*").eq("puzzle_date", data.date).maybeSingle();
    const merged = {
      puzzle_date: data.date,
      povezave_group_ids: data.povezave_group_ids ?? existing?.povezave_group_ids,
      timeline_item_ids: data.timeline_item_ids ?? existing?.timeline_item_ids,
      wend_puzzle_id: data.wend_puzzle_id !== undefined ? data.wend_puzzle_id : existing?.wend_puzzle_id,
      flux_board_id: data.flux_board_id !== undefined ? data.flux_board_id : existing?.flux_board_id,
      zip_puzzle_id: data.zip_puzzle_id !== undefined ? data.zip_puzzle_id : existing?.zip_puzzle_id,
      quote_id: data.quote_id !== undefined ? data.quote_id : existing?.quote_id,
    };
    const missing = ["povezave_group_ids","timeline_item_ids","wend_puzzle_id","flux_board_id","zip_puzzle_id"]
      .filter((k) => !merged[k as keyof typeof merged]);
    if (missing.length > 0) {
      return { ok: false as const, missing };
    }
    const { error } = await sb.from("daily_puzzles").upsert(merged as never, { onConflict: "puzzle_date" });
    if (error) throw error;
    return { ok: true as const };
  });

export const adminDeleteDaily = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) =>
    z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    await sb.from("daily_puzzles").delete().eq("puzzle_date", data.date);
    return { ok: true };
  });

const TABLES = ["connection_groups","timeline_items","wend_puzzles","zip_puzzles","flux_boards","praise_lines"] as const;
type Tbl = typeof TABLES[number];

export interface ContentRow {
  id: string;
  created_at?: string;
  // connection_groups
  theme?: string;
  color?: string;
  words?: unknown;
  difficulty?: number | null;
  // timeline_items
  label?: string;
  year?: number;
  fact?: string | null;
  category?: string | null;
  // wend_puzzles
  grid?: string[];
  // zip_puzzles
  peak_name?: string;
  size?: number;
  points?: unknown;
  solution?: unknown;
  // flux_boards
  initial?: boolean[];
  // praise_lines
  text?: string;
  kind?: string;
  day_of_year?: number | null;
}

/** List content library rows. */
export const adminListContent = createServerFn({ method: "POST" })
  .inputValidator((data: { table: Tbl; search?: string; limit?: number }) =>
    z.object({
      table: z.enum(TABLES),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(1000).optional(),
    }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    let q = sb.from(data.table as "connection_groups").select("*").limit(data.limit ?? 500);
    // Simple search per table on a natural text column
    if (data.search) {
      const col = data.table === "connection_groups" ? "theme"
        : data.table === "timeline_items" ? "label"
        : data.table === "wend_puzzles" ? "theme"
        : data.table === "zip_puzzles" ? "peak_name"
        : data.table === "praise_lines" ? "text"
        : null;
      if (col) q = q.ilike(col, `%${data.search}%`);
    }
    const { data: rows, error } = await q.order("created_at", { ascending: false });
    if (error) throw error;
    return (rows ?? []) as unknown as Array<ContentRow>;
  });

/** Upsert a content row. `row` includes id when updating. */
export const adminUpsertItem = createServerFn({ method: "POST" })
  .inputValidator((data: { table: Tbl; row: Record<string, unknown> }) =>
    z.object({
      table: z.enum(TABLES),
      row: z.record(z.string(), z.unknown()),
    }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: out, error } = await sb.from(data.table as "connection_groups")
      .upsert(data.row as never, { onConflict: "id" })
      .select("*").maybeSingle();
    if (error) throw error;
    return out;
  });

export const adminDeleteItem = createServerFn({ method: "POST" })
  .inputValidator((data: { table: Tbl; id: string }) =>
    z.object({ table: z.enum(TABLES), id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error } = await sb.from(data.table as "connection_groups").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

/** Bulk import via JSON array. Rows without id get inserted; with id upsert. */
export const adminBulkImport = createServerFn({ method: "POST" })
  .inputValidator((data: { table: Tbl; rows: Array<Record<string, unknown>> }) =>
    z.object({
      table: z.enum(TABLES),
      rows: z.array(z.record(z.string(), z.unknown())).min(1).max(2000),
    }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error, count } = await sb.from(data.table as "connection_groups")
      .upsert(data.rows as never, { onConflict: "id", count: "exact" });
    if (error) throw error;
    return { ok: true, count: count ?? data.rows.length };
  });

/** Auto-assign quotes to days so each day of year gets a unique praise line. */
export const adminAssignQuotes = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; days: number }) =>
    z.object({
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      days: z.number().int().min(1).max(400),
    }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: quotes } = await sb.from("praise_lines").select("id").order("created_at", { ascending: true });
    const pool = (quotes ?? []).map((q) => q.id);
    if (pool.length === 0) return { ok: false as const, reason: "no-quotes" };
    const [y, m, d] = data.from.split("-").map(Number);
    const start = Date.UTC(y, m - 1, d);
    let updated = 0;
    for (let i = 0; i < data.days; i++) {
      const dt = new Date(start + i * 24 * 3600 * 1000);
      const dateStr = dt.toISOString().slice(0, 10);
      const doy = Math.floor((dt.getTime() - Date.UTC(dt.getUTCFullYear(), 0, 0)) / 86400000);
      const quoteId = pool[(doy - 1 + pool.length) % pool.length];
      const { data: row } = await sb.from("daily_puzzles").select("puzzle_date").eq("puzzle_date", dateStr).maybeSingle();
      if (!row) continue;
      const { error } = await sb.from("daily_puzzles").update({ quote_id: quoteId }).eq("puzzle_date", dateStr);
      if (!error) updated++;
    }
    return { ok: true as const, updated, poolSize: pool.length };
  });
