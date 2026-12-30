// Server functions for the private groups ("Družbe") feature.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { getPuzzleDate } from "./time";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const gameSchema = z.enum(["povezave", "casovnica", "vijuga", "flux", "planinka", "odmev"]);

function randomCode(len = 6): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no easily-confused chars
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

/** Compute a per-game score. Kazen za namige se vedno izračuna na strežniku. */
export function scoreFor(input: {
  solved: boolean;
  gaveUp: boolean;
  hintsUsed: number;
  durationMs: number;
  penaltyMs: number;
}): number {
  if (!input.solved || input.gaveUp) return 0;
  const penalty = Math.max(0, input.hintsUsed) * 30_000;
  const seconds = Math.floor((Math.max(0, input.durationMs) + penalty) / 1000);
  return Math.max(400, 1000 - 50 * input.hintsUsed - seconds);
}

/** Public: preview an invite without joining. */
export const previewInvite = createServerFn({ method: "POST" })
  .inputValidator((data: { code: string }) =>
    z.object({ code: z.string().min(3).max(16) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: g } = await supabaseAdmin
      .from("groups")
      .select("id, name, emoji, invite_code")
      .ilike("invite_code", data.code)
      .maybeSingle();
    if (!g) return null;
    const { count } = await supabaseAdmin
      .from("group_members")
      .select("*", { count: "exact", head: true })
      .eq("group_id", g.id);
    return { name: g.name, emoji: g.emoji, memberCount: count ?? 0, code: g.invite_code };
  });

/** Auth: create a group. Uses admin client (bypasses RLS) — owner_id is derived
 *  from the validated JWT (context.userId), so this is safe. A DB trigger adds
 *  the owner to group_members automatically. */
export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name: string; emoji?: string | null }) =>
    z
      .object({
        name: z.string().trim().min(1).max(60),
        emoji: z.string().max(4).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let i = 0; i < 5; i++) {
      const code = randomCode(6);
      const { data: row, error } = await supabaseAdmin
        .from("groups")
        .insert({
          name: data.name,
          emoji: data.emoji ?? null,
          owner_id: context.userId,
          invite_code: code,
        })
        .select("*")
        .single();
      if (!error && row) return row;
      if (error && !/duplicate|unique/i.test(error.message)) throw error;
    }
    throw new Error("Ne morem generirati unikatne kode.");
  });

/** Auth: join a group by invite code. The invite code is verified server-side and
 *  the membership row is written with the admin client — clients cannot self-insert
 *  memberships (no INSERT policy on group_members). */
export const joinGroupByCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) =>
    z.object({ code: z.string().min(3).max(16) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: g, error: gErr } = await supabaseAdmin
      .from("groups")
      .select("id")
      .ilike("invite_code", data.code)
      .maybeSingle();
    if (gErr) throw gErr;
    if (!g) throw new Error("Neveljavna koda.");
    const { error: insErr } = await supabaseAdmin
      .from("group_members")
      .insert({ group_id: g.id, user_id: context.userId, role: "member" });
    if (insErr && !/duplicate|unique/i.test(insErr.message)) throw insErr;
    return { groupId: g.id as string };
  });

/** Auth: list groups the current user belongs to. */
export const listMyGroups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("group_members")
      .select("group_id, role, groups!inner(id, name, emoji, invite_code, owner_id, created_at)")
      .eq("user_id", context.userId);
    if (error) throw error;
    return (data ?? []).map((row) => {
      const g = (
        row as unknown as {
          groups: {
            id: string;
            name: string;
            emoji: string | null;
            invite_code: string;
            owner_id: string;
            created_at: string;
          };
        }
      ).groups;
      return { ...g, role: (row as unknown as { role: string }).role };
    });
  });

/** Auth: full dashboard for a group — members, today's stats, weekly leaderboard. */
export const getGroupDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string; date: string }) =>
    z.object({ groupId: z.string().uuid(), date: dateSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: group, error: gErr } = await context.supabase
      .from("groups")
      .select("id, name, emoji, invite_code, owner_id, created_at")
      .eq("id", data.groupId)
      .maybeSingle();
    if (gErr) throw gErr;
    if (!group) throw new Error("Družba ne obstaja ali nimaš dostopa.");

    const { data: members } = await context.supabase
      .from("group_members")
      .select("user_id, role, joined_at")
      .eq("group_id", data.groupId);
    const rawMembers = (members ?? []) as Array<{
      user_id: string;
      role: string;
      joined_at: string;
    }>;
    const memberIds = rawMembers.map((m) => m.user_id);
    const { data: profs } = memberIds.length
      ? await context.supabase
          .from("profiles")
          .select("id, display_name, avatar_url")
          .in("id", memberIds)
      : {
          data: [] as Array<{ id: string; display_name: string | null; avatar_url: string | null }>,
        };
    const profMap = new Map((profs ?? []).map((p) => [p.id, p]));
    const memberList = rawMembers.map((m) => {
      const p = profMap.get(m.user_id);
      return {
        userId: m.user_id,
        role: m.role,
        displayName: p?.display_name ?? "Igralec",
        avatarUrl: p?.avatar_url ?? null,
      };
    });

    // Today's results per member
    const { data: todayRows } = await context.supabase
      .from("group_game_results")
      .select("user_id, game_key, score, solved, duration_ms, penalty_ms, hints_used, completed_at")
      .in("user_id", memberIds.length ? memberIds : ["00000000-0000-0000-0000-000000000000"])
      .eq("puzzle_date", data.date);
    // Last 7 days for weekly (best 5 of 7)
    const weekStart = new Date(data.date + "T00:00:00Z");
    weekStart.setUTCDate(weekStart.getUTCDate() - 6);
    const weekStartStr = weekStart.toISOString().slice(0, 10);
    const { data: weekRows } = await context.supabase
      .from("group_game_results")
      .select("user_id, puzzle_date, game_key, score, solved, duration_ms, penalty_ms")
      .in("user_id", memberIds.length ? memberIds : ["00000000-0000-0000-0000-000000000000"])
      .gte("puzzle_date", weekStartStr)
      .lte("puzzle_date", data.date);

    // Aggregate today: total score + total time + per-game score/time
    type GameEntry = { score: number; timeMs: number; solved: boolean };
    const today = new Map<
      string,
      { total: number; totalTimeMs: number; games: Record<string, GameEntry>; playedGames: number }
    >();
    for (const m of memberList)
      today.set(m.userId, { total: 0, totalTimeMs: 0, games: {}, playedGames: 0 });
    for (const r of todayRows ?? []) {
      const rec = today.get(r.user_id);
      if (!rec) continue;
      const t = (r.duration_ms ?? 0) + (r.penalty_ms ?? 0);
      rec.total += r.score;
      rec.totalTimeMs += t;
      rec.games[r.game_key] = { score: r.score, timeMs: t, solved: !!r.solved };
      rec.playedGames++;
    }

    // Weekly aggregate: best 5 daily-totals per user + per-game sums for breakdown
    const weekly = new Map<string, number>();
    const byUserDay = new Map<string, Map<string, number>>();
    const weeklyGames = new Map<string, Record<string, GameEntry>>();
    const weeklyTotalTime = new Map<string, number>();
    const weeklyPlayedGames = new Map<string, Set<string>>();
    for (const m of memberList) {
      weeklyGames.set(m.userId, {});
      weeklyTotalTime.set(m.userId, 0);
      weeklyPlayedGames.set(m.userId, new Set());
    }
    for (const r of weekRows ?? []) {
      const key = r.user_id as string;
      const day = r.puzzle_date as string;
      const m = byUserDay.get(key) ?? new Map();
      m.set(day, (m.get(day) ?? 0) + (r.score as number));
      byUserDay.set(key, m);
      const games = weeklyGames.get(key);
      if (games) {
        const t = (r.duration_ms ?? 0) + (r.penalty_ms ?? 0);
        const prev = games[r.game_key] ?? { score: 0, timeMs: 0, solved: false };
        games[r.game_key] = {
          score: prev.score + (r.score as number),
          timeMs: prev.timeMs + t,
          solved: prev.solved || !!r.solved,
        };
        weeklyTotalTime.set(key, (weeklyTotalTime.get(key) ?? 0) + t);
        weeklyPlayedGames.get(key)?.add(r.game_key as string);
      }
    }
    for (const [uid, m] of byUserDay) {
      const daily = Array.from(m.values())
        .sort((a, b) => b - a)
        .slice(0, 5);
      weekly.set(
        uid,
        daily.reduce((a, b) => a + b, 0),
      );
    }

    // Winners per game today
    const gameWinners: Record<string, { userId: string; score: number } | null> = {};
    for (const g of ["povezave", "casovnica", "vijuga", "flux", "planinka", "odmev"]) {
      let best: { userId: string; score: number } | null = null;
      for (const r of todayRows ?? []) {
        if (r.game_key !== g) continue;
        if (!best || r.score > best.score) best = { userId: r.user_id, score: r.score };
      }
      gameWinners[g] = best;
    }

    return {
      group,
      isOwner: group.owner_id === context.userId,
      members: memberList,
      today: memberList.map((m) => ({
        ...m,
        ...(today.get(m.userId) ?? {
          total: 0,
          totalTimeMs: 0,
          games: {} as Record<string, GameEntry>,
          playedGames: 0,
        }),
      })),
      weekly: memberList
        .map((m) => ({
          ...m,
          total: weekly.get(m.userId) ?? 0,
          totalTimeMs: weeklyTotalTime.get(m.userId) ?? 0,
          playedGames: weeklyPlayedGames.get(m.userId)?.size ?? 0,
          games: weeklyGames.get(m.userId) ?? {},
        }))
        .sort((a, b) => b.total - a.total),
      playedToday: (todayRows ?? []).map((r) => r.user_id).filter((v, i, a) => a.indexOf(v) === i)
        .length,
      totalMembers: memberList.length,
      gameWinners,
    };
  });

/** Auth: submit today's per-game score for this signed-in user (idempotent). */
export const submitGroupScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      date: string;
      game: string;
      solved: boolean;
      gaveUp: boolean;
      mistakes: number;
      hintsUsed: number;
      durationMs: number;
      penaltyMs: number;
    }) =>
      z
        .object({
          date: dateSchema,
          game: gameSchema,
          solved: z.boolean(),
          gaveUp: z.boolean(),
          mistakes: z.number().int().min(0).max(50),
          hintsUsed: z.number().int().min(0).max(50),
          durationMs: z
            .number()
            .int()
            .min(0)
            .max(24 * 3600 * 1000),
          penaltyMs: z
            .number()
            .int()
            .min(0)
            .max(24 * 3600 * 1000),
        })
        .parse(data),
  )
  .handler(async ({ data, context }) => {
    if (data.date > getPuzzleDate()) throw new Error("Uganka še ni na voljo.");
    const score = scoreFor(data);
    // First insert wins — no update path (no UPDATE policy).
    const { error } = await context.supabase.from("group_game_results").insert({
      user_id: context.userId,
      puzzle_date: data.date,
      game_key: data.game as "povezave" | "casovnica" | "vijuga" | "flux" | "planinka" | "odmev",
      score,
      solved: data.solved,
      mistakes: data.mistakes,
      hints_used: data.hintsUsed,
      duration_ms: data.durationMs,
      penalty_ms: data.penaltyMs,
      gave_up: data.gaveUp,
    });
    if (error && !/duplicate|unique/i.test(error.message)) throw error;
    return { ok: true, score };
  });

export const regenerateInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string }) =>
    z.object({ groupId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    for (let i = 0; i < 5; i++) {
      const code = randomCode(6);
      const { data: row, error } = await context.supabase
        .from("groups")
        .update({ invite_code: code })
        .eq("id", data.groupId)
        .eq("owner_id", context.userId)
        .select("invite_code")
        .maybeSingle();
      if (!error && row) return { code: row.invite_code };
      if (error && !/duplicate|unique/i.test(error.message)) throw error;
    }
    throw new Error("Ne morem generirati unikatne kode.");
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string; userId: string }) =>
    z.object({ groupId: z.string().uuid(), userId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    // Owner-only via RLS: owner_id check runs in the "members leave self" policy (is_group_owner).
    const { error } = await context.supabase
      .from("group_members")
      .delete()
      .eq("group_id", data.groupId)
      .eq("user_id", data.userId);
    if (error) throw error;
    return { ok: true };
  });

export const leaveGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string }) =>
    z.object({ groupId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("group_members")
      .delete()
      .eq("group_id", data.groupId)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const deleteGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string }) =>
    z.object({ groupId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("groups")
      .delete()
      .eq("id", data.groupId)
      .eq("owner_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

/** Auth: backfill today's group_game_results for the signed-in user from
 *  the anonymous `plays` table keyed by the local playerId. Idempotent. */
export const syncTodayFromPlays = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { playerId: string; date: string }) =>
    z.object({ playerId: z.string().uuid(), date: dateSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("plays")
      .select("game, solved, gave_up, duration_ms, penalty_ms, hints_used, mistakes")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date);
    if (error) throw error;
    const finished = (rows ?? []).filter((r) => r.solved || r.gave_up);
    if (!finished.length) return { inserted: 0 };
    let inserted = 0;
    for (const r of finished) {
      const durationMs = r.duration_ms ?? 0;
      const penaltyMs = r.penalty_ms ?? 0;
      const score = scoreFor({
        solved: !!r.solved,
        gaveUp: !!r.gave_up,
        hintsUsed: r.hints_used ?? 0,
        durationMs,
        penaltyMs,
      });
      const { error: insErr } = await context.supabase.from("group_game_results").insert({
        user_id: context.userId,
        puzzle_date: data.date,
        game_key: r.game as "povezave" | "casovnica" | "vijuga" | "flux" | "planinka" | "odmev",
        score,
        solved: !!r.solved,
        mistakes: r.mistakes ?? 0,
        hints_used: r.hints_used ?? 0,
        duration_ms: durationMs,
        penalty_ms: penaltyMs,
        gave_up: !!r.gave_up,
      });
      if (!insErr) inserted++;
      else if (!/duplicate|unique/i.test(insErr.message)) throw insErr;
    }
    return { inserted };
  });
