import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPuzzleDate } from "@/lib/time";
import { extraScore, MAX_DURATION_MS, RESULT_GAMES, type ExtraResult } from "./results";

const item = z.object({
  game: z.enum(RESULT_GAMES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  solved: z.boolean(),
  durationMs: z.number().int().min(0).max(MAX_DURATION_MS),
  hintsUsed: z.number().int().min(0).max(500),
  mistakes: z.number().int().min(0).max(5000),
  progress: z.number().min(0).max(1).optional(),
});

/** Shrani prvi rezultat igralca za igro in dan; poznejših ne prepiše. */
export const recordExtraResults = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string; items: ExtraResult[] }) => z.object({ playerId: z.string().uuid(), items: z.array(item).min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const today = getPuzzleDate();
    const rows = data.items.filter((i) => i.date <= today && i.date >= "2026-07-01").map((i) => ({
      player_id: data.playerId, game: i.game, puzzle_date: i.date, solved: i.solved, duration_ms: i.durationMs, hints_used: i.hintsUsed, mistakes: i.mistakes,
      score: extraScore(i), detail: i.progress === undefined ? {} : { progress: i.progress },
    }));
    if (!rows.length) return { ok: true };
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id", ignoreDuplicates: true });
    const { error } = await sb.from("extra_results").upsert(rows, { onConflict: "player_id,game,puzzle_date", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface ExtraGameSummary { game: string; players: number; finished: number; solvedPct: number; medianMs: number | null }
/** Admin: igranost dodatnih iger v zadnjih 28 dneh. */
export const adminExtraSummary = createServerFn({ method: "GET" }).handler(async (): Promise<ExtraGameSummary[]> => {
  const { requireAdmin } = await import("@/lib/admin-auth.server");
  await requireAdmin();
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - 28 * 864e5).toISOString();
  const rows: { game: string; player_id: string; solved: boolean; duration_ms: number }[] = [];
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await sb.from("extra_results").select("game, player_id, solved, duration_ms").gte("completed_at", since).order("completed_at").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return RESULT_GAMES.map((g) => {
    const mine = rows.filter((r) => r.game === g), times = mine.filter((r) => r.solved).map((r) => r.duration_ms).sort((a, b) => a - b);
    return { game: g, players: new Set(mine.map((r) => r.player_id)).size, finished: mine.length, solvedPct: mine.length ? Math.round((times.length / mine.length) * 100) : 0, medianMs: times.length ? times[Math.floor(times.length / 2)] : null };
  });
});
