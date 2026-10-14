// Dnevni NIZ — strežniške funkcije. Vir resnice je baza (edition_id = dnevna izdaja 5.00–4.59).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { getPuzzleDate } from "./time";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const DAILY = ["povezave", "casovnica", "vijuga", "planinka", "odmev"] as const;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface StreakResult {
  changed: boolean;
  outcome: "already" | "started" | "continued" | "paused" | "repaired" | "restarted";
  current: number;
  longest: number;
  pauses: number;
  totalActiveDays: number;
  state: string;
  pauseAwarded: boolean;
  milestone: number | null;
}

/** Prvo smiselno igralno dejanje v redni dnevni igri kvalificira današnjo izdajo. */
export const qualifyStreak = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; game: string }) =>
    z.object({ playerId: z.string().uuid(), game: z.enum(DAILY) }).parse(data),
  )
  .handler(async ({ data }): Promise<StreakResult> => {
    const sb = await admin();
    // Izdaja se določi na strežniku — uri naprave ne zaupamo.
    const edition = getPuzzleDate();
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id" });
    const { data: res, error } = await sb.rpc("streak_qualify" as never, {
      p_player_id: data.playerId,
      p_edition: edition,
      p_game: data.game,
    } as never);
    if (error) throw error;
    return res as unknown as StreakResult;
  });

/** Trenutno stanje niza (samo branje). */
export const getStreakState = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: s } = await sb
      .from("player_streaks" as "praise_lines")
      .select("*")
      .eq("player_id" as never, data.playerId)
      .maybeSingle();
    const row = s as unknown as {
      current_streak: number;
      longest_streak: number;
      streak_pauses_available: number;
      total_active_days: number;
      last_accounted_edition_id: string | null;
      streak_state: string;
    } | null;
    return {
      current: row?.current_streak ?? 0,
      longest: row?.longest_streak ?? 0,
      pauses: row?.streak_pauses_available ?? 0,
      totalActiveDays: row?.total_active_days ?? 0,
      lastEdition: row?.last_accounted_edition_id ?? null,
      state: row?.streak_state ?? "active",
      qualifiedToday: (row?.last_accounted_edition_id ?? null) === getPuzzleDate(),
    };
  });

/** Poveže niz naprave s prijavljenim računom (niz sledi uporabniku na druge naprave). */
export const linkStreakAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const userId = context.userId;
    const { data: rowsRaw } = await sb
      .from("player_streaks" as "praise_lines")
      .select("*")
      .or(`player_id.eq.${data.playerId},user_id.eq.${userId}` as never);
    const rows = (rowsRaw ?? []) as unknown as Array<{
      player_id: string;
      current_streak: number;
      longest_streak: number;
      total_active_days: number;
      streak_pauses_available: number;
      last_accounted_edition_id: string | null;
    }>;
    if (rows.length === 0) return { ok: true, linked: false };

    const merged = rows.reduce(
      (a, r) => ({
        current: Math.max(a.current, r.current_streak ?? 0),
        longest: Math.max(a.longest, r.longest_streak ?? 0),
        total: Math.max(a.total, r.total_active_days ?? 0),
        pauses: Math.max(a.pauses, r.streak_pauses_available ?? 0),
        last:
          !a.last || (r.last_accounted_edition_id ?? "") > a.last
            ? r.last_accounted_edition_id ?? a.last
            : a.last,
      }),
      { current: 0, longest: 0, total: 0, pauses: 0, last: null as string | null },
    );

    // Odvzemi povezavo starim vrsticam, nato jo dodeli tej napravi.
    for (const r of rows) {
      if (r.player_id !== data.playerId) {
        await sb
          .from("player_streaks" as "praise_lines")
          .update({ user_id: null } as never)
          .eq("player_id" as never, r.player_id);
      }
    }
    await sb
      .from("player_streaks" as "praise_lines")
      .upsert(
        {
          player_id: data.playerId,
          user_id: userId,
          current_streak: merged.current,
          longest_streak: merged.longest,
          total_active_days: merged.total,
          streak_pauses_available: Math.min(2, merged.pauses),
          last_accounted_edition_id: merged.last,
          last_qualified_edition_id: merged.last,
          updated_at: new Date().toISOString(),
        } as never,
        { onConflict: "player_id" } as never,
      );
    return { ok: true, linked: true };
  });

/** Podatki za stran »Moj niz«: kvalificirani dnevi, zamrznjeni dnevi in posebni dosežki (samo branje). */
export const getStreakHistory = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const [{ data: q }, { data: ev }] = await Promise.all([
      sb
        .from("streak_qualifications" as "praise_lines")
        .select("edition_id")
        .eq("player_id" as never, data.playerId)
        .order("edition_id" as never, { ascending: true })
        .limit(2000),
      sb
        .from("streak_events" as "praise_lines")
        .select("event, edition_id")
        .eq("player_id" as never, data.playerId)
        .in("event" as never, ["streak_pause_used", "streak_repaired", "streak_restarted"] as never)
        .limit(2000),
    ]);
    const days = ((q ?? []) as unknown as Array<{ edition_id: string }>).map((r) => r.edition_id);
    const events = (ev ?? []) as unknown as Array<{ event: string; edition_id: string }>;
    const set = new Set(days);
    const frozen: string[] = [];
    const DAY = 86400000;
    for (const e of events) {
      if (e.event !== "streak_pause_used" && e.event !== "streak_repaired") continue;
      // Zamrznjeni so vsi manjkajoči dnevi tik pred izdajo, ko je bil premor porabljen.
      let t = Date.parse(`${e.edition_id}T00:00:00Z`) - DAY;
      for (let i = 0; i < 7; i++, t -= DAY) {
        const d = new Date(t).toISOString().slice(0, 10);
        if (set.has(d)) break;
        frozen.push(d);
      }
    }
    return {
      days,
      frozen,
      comebacks: events.filter((e) => e.event === "streak_restarted").length,
      freezesUsed: events.filter((e) => e.event === "streak_pause_used").length,
    };
  });
