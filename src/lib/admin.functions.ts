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
      total: number;
      solved: number;
      gaveUp: number;
      medianMs: number;
      avgHints: number;
      avgMistakes: number;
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
        total: gr.length,
        solved: solved.length,
        gaveUp: gr.filter((r) => r.gave_up).length,
        medianMs: median,
        avgHints: gr.length ? hints / gr.length : 0,
        avgMistakes: gr.length ? mist / gr.length : 0,
      };
    }
    // Player counts
    const { count: totalPlayers } = await sb.from("players").select("*", { count: "exact", head: true });
    return {
      dailyPlayers: players.size,
      totalPlayers: totalPlayers ?? 0,
      perGame,
    };
  });

/** List daily calendar (upcoming N days). */
export const adminListCalendar = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; days: number }) =>
    z.object({ from: z.string(), days: z.number().min(1).max(60) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("*")
      .gte("puzzle_date", data.from)
      .order("puzzle_date", { ascending: true })
      .limit(data.days);
    return rows ?? [];
  });

/** List content library, small helper for browsing. */
export const adminListContent = createServerFn({ method: "POST" })
  .inputValidator((data: { table: string }) =>
    z.object({ table: z.enum(["connection_groups","timeline_items","wend_puzzles","zip_puzzles","flux_boards","praise_lines"]) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: rows } = await sb.from(data.table as "connection_groups").select("*").order("created_at", { ascending: false }).limit(200);
    return rows ?? [];
  });
