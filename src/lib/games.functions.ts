// Server functions for the player-facing app. Anonymous — playerId comes from client localStorage.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const gameSchema = z.enum(["povezave", "casovnica", "vijuga", "flux", "planinka"]);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Load the daily puzzle bundle plus this player's current play state per game. */
export const getDailyBundle = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string }) =>
    z.object({ playerId: z.string().optional().default(""), date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: daily, error } = await sb
      .from("daily_puzzles")
      .select("*")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    if (error) throw error;
    if (!daily) return { date: data.date, ready: false as const };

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

    let plays: Array<{ game: string; solved: boolean; duration_ms: number | null; penalty_ms: number; hints_used: number; mistakes: number; gave_up: boolean }> = [];
    if (data.playerId) {
      const { data: rows } = await sb
        .from("plays")
        .select("game, solved, duration_ms, penalty_ms, hints_used, mistakes, gave_up")
        .eq("player_id", data.playerId)
        .eq("puzzle_date", data.date);
      plays = (rows ?? []) as typeof plays;
    }

    return {
      date: data.date,
      ready: true as const,
      povezave: povezave.data ?? [],
      casovnica: casovnica.data ?? [],
      wend: wend.data,
      flux: flux.data,
      zip: zip.data,
      quote: quote.data,
      plays,
    };
  });

export const ensurePlayer = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: existing } = await sb.from("players").select("id").eq("id", data.playerId).maybeSingle();
    if (!existing) {
      await sb.from("players").insert({ id: data.playerId });
    }
    return { ok: true };
  });

export const startPlay = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string; game: string }) =>
    z.object({ playerId: z.string().uuid(), date: dateSchema, game: gameSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    // Ensure player exists
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id" });
    // Insert play row if none, otherwise return existing
    const { data: existing } = await sb
      .from("plays")
      .select("*")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .maybeSingle();
    if (existing) return { play: existing };
    const { data: inserted, error } = await sb
      .from("plays")
      .insert({
        player_id: data.playerId,
        puzzle_date: data.date,
        game: data.game,
      })
      .select()
      .single();
    if (error) throw error;
    return { play: inserted };
  });

export const submitPlay = createServerFn({ method: "POST" })
  .inputValidator((data: {
    playerId: string;
    date: string;
    game: string;
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    durationMs: number;
    penaltyMs: number;
    gaveUp: boolean;
    raw?: unknown;
  }) =>
    z.object({
      playerId: z.string().uuid(),
      date: dateSchema,
      game: gameSchema,
      solved: z.boolean(),
      mistakes: z.number().int().min(0).max(50),
      hintsUsed: z.number().int().min(0).max(10),
      durationMs: z.number().int().min(0).max(24 * 3600 * 1000),
      penaltyMs: z.number().int().min(0).max(24 * 3600 * 1000),
      gaveUp: z.boolean(),
      raw: z.unknown().optional(),
    }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id" });
    const { error } = await sb.from("plays").upsert({
      player_id: data.playerId,
      puzzle_date: data.date,
      game: data.game as "povezave" | "casovnica" | "vijuga" | "flux" | "planinka",
      solved: data.solved,
      mistakes: data.mistakes,
      hints_used: data.hintsUsed,
      duration_ms: data.durationMs,
      penalty_ms: data.penaltyMs,
      gave_up: data.gaveUp,
      completed_at: new Date().toISOString(),
      raw: (data.raw ?? null) as never,
    }, { onConflict: "player_id,puzzle_date,game" });
    if (error) throw error;

    // Get stats and comparison
    const totalMs = data.durationMs + data.penaltyMs;
    const { data: peers } = await sb
      .from("plays")
      .select("duration_ms, penalty_ms, solved, hints_used")
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .eq("solved", true);
    const rows = peers ?? [];
    const times = rows.map((r) => (r.duration_ms ?? 0) + (r.penalty_ms ?? 0)).sort((a, b) => a - b);
    const solvedCount = times.length;
    let percentileFaster = 0;
    if (solvedCount > 0) {
      const slowerCount = times.filter((t) => t > totalMs).length;
      percentileFaster = Math.round((slowerCount / solvedCount) * 100);
    }
    return {
      ok: true,
      totalMs,
      solvedCount,
      percentileFaster,
      earlyBird: solvedCount < 50,
    };
  });

export const getStreak = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: s } = await sb.from("streaks").select("*").eq("player_id", data.playerId).maybeSingle();
    return {
      current: s?.current_streak ?? 0,
      longest: s?.longest_streak ?? 0,
      freezesLeft: s?.freezes_left ?? 1,
      lastPerfect: s?.last_perfect_date ?? null,
    };
  });

/** Called after all 5 games are solved on a given day — updates the streak. */
export const finalizeDay = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string }) =>
    z.object({ playerId: z.string().uuid(), date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    // Check all 5 solved
    const { data: plays } = await sb
      .from("plays")
      .select("game, solved")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date);
    const solvedGames = new Set((plays ?? []).filter((p) => p.solved).map((p) => p.game));
    const perfect = solvedGames.size === 5;
    if (!perfect) return { perfect: false };

    const { data: s } = await sb.from("streaks").select("*").eq("player_id", data.playerId).maybeSingle();
    let current = 1;
    if (s?.last_perfect_date) {
      const prev = new Date(s.last_perfect_date + "T00:00:00Z");
      const cur = new Date(data.date + "T00:00:00Z");
      const diff = Math.round((cur.getTime() - prev.getTime()) / (24 * 3600 * 1000));
      if (diff === 1) current = (s.current_streak ?? 0) + 1;
      else if (diff === 0) current = s.current_streak ?? 1;
      else current = 1;
    }
    const longest = Math.max(current, s?.longest_streak ?? 0);
    await sb.from("streaks").upsert({
      player_id: data.playerId,
      current_streak: current,
      longest_streak: longest,
      last_perfect_date: data.date,
      freezes_left: s?.freezes_left ?? 1,
      freezes_week: s?.freezes_week ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "player_id" });

    // Total time
    const totals = (plays ?? []).reduce((acc, p) => acc, 0);
    return { perfect: true, current, longest, totals };
  });

/** Simple day stats — solve counts per game. */
export const getDayStats = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) =>
    z.object({ date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: rows } = await sb
      .from("plays")
      .select("game, solved")
      .eq("puzzle_date", data.date);
    const out: Record<string, { solved: number; total: number }> = {};
    for (const r of rows ?? []) {
      const g = r.game;
      out[g] = out[g] ?? { solved: 0, total: 0 };
      out[g].total += 1;
      if (r.solved) out[g].solved += 1;
    }
    return out;
  });
