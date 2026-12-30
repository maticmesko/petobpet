// Osebna statistika igralca — izračunana samo iz resničnih zapisov iger in niza.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPuzzleDate } from "./time";
import { scoreFor } from "./druzbe.functions";

export const STATS_GAMES = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
export type StatsGame = (typeof STATS_GAMES)[number];

export const SCORE_BUCKETS = ["0", "1–199", "200–399", "400–599", "600–799", "800+"] as const;

export interface StatsPlay {
  date: string;
  game: StatsGame;
  solved: boolean;
  gaveUp: boolean;
  totalMs: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  at: string | null;
}

export interface PlayerStats {
  firstDate: string | null;
  playsCount: number;
  currentStreak: number;
  longestStreak: number;
  avgSolvedMs: number | null;
  /** Povprečni delež igralcev, ki so bili počasnejši; null, ko primerjave ni. */
  fasterPct: number | null;
  plays: StatsPlay[];
  today: string;
}

function bucket(score: number): number {
  if (score <= 0) return 0;
  if (score < 200) return 1;
  if (score < 400) return 2;
  if (score < 600) return 3;
  if (score < 800) return 4;
  return 5;
}
export { bucket as scoreBucket };

export const getPlayerStats = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }): Promise<PlayerStats> => {
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const today = getPuzzleDate();

    const [{ data: rows }, { data: streak }] = await Promise.all([
      sb
        .from("plays")
        .select(
          "puzzle_date, game, solved, gave_up, duration_ms, penalty_ms, mistakes, hints_used, completed_at",
        )
        .eq("player_id", data.playerId)
        .in("game", STATS_GAMES as unknown as "povezave"[])
        .not("completed_at", "is", null)
        .order("puzzle_date", { ascending: true })
        .limit(5000),
      sb
        .from("player_streaks" as "praise_lines")
        .select("*")
        .eq("player_id" as never, data.playerId)
        .maybeSingle(),
    ]);

    const plays: StatsPlay[] = (rows ?? [])
      .filter((r) => r.solved || r.gave_up)
      .map((r) => ({
        date: r.puzzle_date,
        game: r.game as StatsGame,
        solved: !!r.solved && !r.gave_up,
        gaveUp: !!r.gave_up,
        totalMs: (r.duration_ms ?? 0) + (r.penalty_ms ?? 0),
        mistakes: r.mistakes ?? 0,
        hintsUsed: r.hints_used ?? 0,
        score: scoreFor({
          solved: !!r.solved,
          gaveUp: !!r.gave_up,
          hintsUsed: r.hints_used ?? 0,
          durationMs: r.duration_ms ?? 0,
          penaltyMs: r.penalty_ms ?? 0,
        }),
        at: r.completed_at ?? null,
      }));

    const solved = plays.filter((p) => p.solved);
    const avgSolvedMs = solved.length
      ? Math.round(solved.reduce((s, p) => s + p.totalMs, 0) / solved.length)
      : null;

    // Primerjava z drugimi igralci na istih izdajah in igrah (zadnjih 90 izdaj).
    let fasterPct: number | null = null;
    const recent = solved.slice(-90 * 5);
    const dates = [...new Set(recent.map((p) => p.date))];
    if (dates.length) {
      const { data: peers } = await sb
        .from("plays")
        .select("puzzle_date, game, duration_ms, penalty_ms")
        .in("puzzle_date", dates)
        .in("game", STATS_GAMES as unknown as "povezave"[])
        .eq("solved", true)
        .eq("gave_up", false)
        .neq("player_id", data.playerId)
        .limit(50000);
      const byKey = new Map<string, number[]>();
      for (const p of peers ?? []) {
        const k = `${p.puzzle_date}|${p.game}`;
        const list = byKey.get(k) ?? [];
        list.push((p.duration_ms ?? 0) + (p.penalty_ms ?? 0));
        byKey.set(k, list);
      }
      const pcts: number[] = [];
      for (const p of recent) {
        const others = byKey.get(`${p.date}|${p.game}`);
        if (!others?.length) continue;
        pcts.push(others.filter((t) => t > p.totalMs).length / others.length);
      }
      if (pcts.length)
        fasterPct = Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100);
    }

    const s = streak as unknown as { current_streak?: number; longest_streak?: number } | null;
    return {
      firstDate: plays[0]?.date ?? null,
      playsCount: plays.length,
      currentStreak: s?.current_streak ?? 0,
      longestStreak: s?.longest_streak ?? 0,
      avgSolvedMs,
      fasterPct,
      plays,
      today,
    };
  });
