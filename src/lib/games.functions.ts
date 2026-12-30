// Server functions for the player-facing app. Anonymous — playerId comes from client localStorage.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateFlux, generatePlaninka } from "./generators";
import { DEFAULT_POVEZAVE, DEFAULT_CASOVNICA, DEFAULT_VIJUGA } from "./default-events";
import { getPuzzleDate } from "./time";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const gameSchema = z.enum(["povezave", "casovnica", "vijuga", "flux", "planinka", "odmev"]);
const DAILY_GAMES = ["povezave", "casovnica", "vijuga", "planinka", "odmev"] as const;

/**
 * Prihodnjih ugank ni mogoče prenesti vnaprej (preprečuje "plonkanje" —
 * predogled jutrišnjih rešitev in reševanje pred 5.00).
 */
function assertNotFuture(date: string) {
  if (date > getPuzzleDate()) throw new Error("Uganka še ni na voljo.");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const LEVEL_TO_COLOR = ["yellow", "green", "blue", "purple"] as const;

interface PovezaveEventGroup {
  level: number;
  name?: string;
  theme?: string;
  category?: string;
  title?: string;
  label?: string;
  topic?: string;
  kategorija?: string;
  words: string[];
}
interface CasovnicaEventItem {
  text: string;
  year: number;
  yearLabel?: string;
  fact?: string;
}
interface VijugaEventWord {
  word: string;
  path: [number, number][];
}

function firstNonEmptyText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/** Build the daily bundle: events (povezave/casovnica/vijuga) + generated (flux/planinka). */
export const getDailyBundle = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string }) =>
    z.object({ playerId: z.string().optional().default(""), date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    assertNotFuture(data.date);
    if (data.date < getPuzzleDate()) {
      const { isArchiveEnabled } = await import("./site-settings.server");
      if (!(await isArchiveEnabled())) throw new Error("Arhiv preteklih izdaj je zaprt.");
      const { assertArchiveDay } = await import("./billing/access.server");
      await assertArchiveDay(data.date);
    }
    const sb = await admin();
    const { data: dailyRow, error } = await sb
      .from("daily_puzzles")
      .select("*")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    if (error) throw error;

    // SOS: če za dan manjka katera uganka, jo takoj nadomesti s staro/neuporabljeno.
    let daily = dailyRow;
    const needsRepair =
      !daily ||
      (
        ["povezave_event_id", "casovnica_event_id", "vijuga_event_id", "planinka_event_id"] as const
      ).some((k) => !(daily as unknown as Record<string, unknown>)[k]);
    if (needsRepair && data.date <= getPuzzleDate()) {
      try {
        const { repairDay } = await import("./readiness.server");
        await repairDay(data.date, { allowReuse: data.date === getPuzzleDate() });
        const { data: again } = await sb
          .from("daily_puzzles")
          .select("*")
          .eq("puzzle_date", data.date)
          .maybeSingle();
        if (again) daily = again;
      } catch (e) {
        console.error(
          "[SOS] popravilo dneva ni uspelo:",
          e instanceof Error ? e.message : String(e),
        );
      }
    }

    // Preklop: uporabi načrtovano ploščo (če je v koledarju), sicer generiraj.
    const fluxBoardId =
      (daily as unknown as { flux_board_id?: string | null })?.flux_board_id ?? null;
    let flux: { size: number; initial: boolean[] } = generateFlux(data.date);
    if (fluxBoardId) {
      const { data: fb } = await sb
        .from("flux_boards" as "povezave_events")
        .select("size, initial")
        .eq("id", fluxBoardId)
        .maybeSingle();
      const row = fb as unknown as { size?: number; initial?: boolean[] } | null;
      if (row?.size && Array.isArray(row.initial) && row.initial.length === row.size * row.size) {
        flux = { size: row.size, initial: row.initial };
      }
    }

    const povId = (daily?.povezave_event_id as string | null) ?? null;
    const casId = (daily?.casovnica_event_id as string | null) ?? null;
    const vijId = (daily?.vijuga_event_id as string | null) ?? null;
    const planId =
      (daily as unknown as { planinka_event_id?: string | null })?.planinka_event_id ?? null;

    const [povEv, casEv, vijEv, planEv, quote, songRow] = await Promise.all([
      povId
        ? sb.from("povezave_events").select("*").eq("id", povId).maybeSingle()
        : Promise.resolve({ data: null }),
      casId
        ? sb.from("casovnica_events").select("*").eq("id", casId).maybeSingle()
        : Promise.resolve({ data: null }),
      vijId
        ? sb.from("vijuga_events").select("*").eq("id", vijId).maybeSingle()
        : Promise.resolve({ data: null }),
      planId
        ? sb
            .from("planinka_events" as "povezave_events")
            .select("*")
            .eq("id", planId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      daily?.quote_id
        ? sb
            .from("praise_lines")
            .select("*")
            .eq("id", daily.quote_id as string)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      sb
        .from("daily_song" as "praise_lines")
        .select("*")
        .eq("puzzle_date" as never, data.date)
        .maybeSingle(),
    ]);

    // Fallback na privzete vgrajene evente, če admin za dan še ni izbral.
    const povSrc = (povEv.data ?? DEFAULT_POVEZAVE) as { id: string; groups: PovezaveEventGroup[] };
    const casSrc = (casEv.data ?? DEFAULT_CASOVNICA) as {
      id: string;
      theme: string;
      items: CasovnicaEventItem[];
    };
    const vijSrc = (vijEv.data ?? DEFAULT_VIJUGA) as {
      id: string;
      theme: string;
      grid: string[];
      words: VijugaEventWord[];
    };

    const povezave = (povSrc.groups as PovezaveEventGroup[]).map((g, i) => ({
      id: `${povSrc.id}:${i}`,
      theme:
        firstNonEmptyText(g.category, g.kategorija, g.name, g.theme, g.title, g.label, g.topic) ||
        `Skupina ${i + 1}`,
      words: g.words,
      color: LEVEL_TO_COLOR[g.level] ?? "yellow",
      difficulty: g.level ?? null,
    }));

    const casovnica = (casSrc.items as CasovnicaEventItem[]).map((it, i) => ({
      id: `${casSrc.id}:${i}`,
      label: it.text,
      year: it.year,
      category: casSrc.theme,
      fact: it.fact ?? null,
    }));

    const wend = { theme: vijSrc.theme, grid: vijSrc.grid, words: vijSrc.words };

    const planData = planEv.data as unknown as {
      peak?: string;
      difficulty?: number;
      size?: number;
      checkpoints?: Array<{ r: number; c: number; n: number }>;
      solution?: Array<[number, number]>;
      blocked?: Array<[number, number]>;
      walls?: Array<[number, number, number, number]>;
    } | null;
    // Ročno naložena (bulk uvožena) Planinka ima svojo mrežo — uporabi njo.
    // Od 31. 12. 2026 so Planinke vedno generirane (težje); ročne mreže so bile prelahke.
    const { PLANINKA_HARD_FROM } = await import("./generators");
    const hasManualBoard =
      data.date < PLANINKA_HARD_FROM &&
      !!planData &&
      Array.isArray(planData.solution) &&
      planData.solution.length > 3 &&
      Array.isArray(planData.checkpoints) &&
      planData.checkpoints.length >= 2 &&
      !!planData.size;
    const zip = hasManualBoard
      ? {
          size: Number(planData!.size),
          points: planData!.checkpoints!,
          solution: planData!.solution!,
          blocked: planData!.blocked ?? [],
          walls: planData!.walls ?? [],
          peak_name: planData!.peak || "Vrh",
        }
      : generatePlaninka(data.date, {
          peak: planData?.peak,
          difficulty: planData?.difficulty,
        });

    // Zdaj je dan vedno pripravljen (FLUX+Planinka generirano, ostalo default fallback).
    const ready = true;

    let plays: Array<{
      game: string;
      solved: boolean;
      duration_ms: number | null;
      penalty_ms: number;
      hints_used: number;
      mistakes: number;
      gave_up: boolean;
    }> = [];
    if (data.playerId) {
      const { data: rows } = await sb
        .from("plays")
        .select("game, solved, duration_ms, penalty_ms, hints_used, mistakes, gave_up")
        .eq("player_id", data.playerId)
        .eq("puzzle_date", data.date);
      plays = (rows ?? []) as typeof plays;
    }

    const song = songRow.data as unknown as {
      title: string;
      artist: string;
      preview_url: string;
      artwork_url: string | null;
      itunes_track_id: number | null;
      category: string;
      clip_start_ms: number | null;
    } | null;
    const odmev = song
      ? {
          title: song.title,
          artist: song.artist,
          previewUrl: song.preview_url,
          artworkUrl: song.artwork_url,
          itunesId: song.itunes_track_id,
          category: song.category,
          clipStartMs: song.clip_start_ms ?? 0,
        }
      : null;


    // Assigned archive numbers for today's real (non-default) puzzles.
    const numbers: {
      povezave?: number;
      casovnica?: number;
      vijuga?: number;
      planinka?: number;
      odmev?: number;
    } = {};
    type LookupKey = "povezave" | "casovnica" | "vijuga" | "planinka" | "odmev";
    const lookups: Array<[LookupKey, string | null]> = [
      ["povezave", povEv.data ? povId : null],
      ["casovnica", casEv.data ? casId : null],
      ["vijuga", vijEv.data ? vijId : null],
      ["planinka", planEv.data ? planId : null],
      [
        "odmev",
        song ? (song.itunes_track_id ? String(song.itunes_track_id) : `date:${data.date}`) : null,
      ],
    ];
    const active = lookups.filter((l): l is [LookupKey, string] => Boolean(l[1]));
    if (active.length > 0) {
      const orFilter = active
        .map(([g, id]) => `and(game_type.eq.${g},puzzle_id.eq.${id})`)
        .join(",");
      const { data: entries } = await sb
        .from("puzzle_archive_entries" as "praise_lines")
        .select("game_type, puzzle_id, puzzle_number")
        .or(orFilter as never);
      const rows = (entries ?? []) as unknown as Array<{
        game_type: LookupKey;
        puzzle_id: string;
        puzzle_number: number;
      }>;
      for (const r of rows) numbers[r.game_type] = r.puzzle_number;
    }

    return {
      date: data.date,
      ready,
      povezave,
      povezaveTitle: (povSrc as { name?: string } | null)?.name ?? null,
      casovnica,
      wend,
      flux,
      zip,
      odmev,
      quote: quote.data,
      editorName: (daily as unknown as { editor_name?: string | null } | null)?.editor_name ?? null,
      plays,
      numbers,
    };
  });

export const ensurePlayer = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: existing } = await sb
      .from("players")
      .select("id")
      .eq("id", data.playerId)
      .maybeSingle();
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
    assertNotFuture(data.date);
    const sb = await admin();
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id" });
    const { error: upErr } = await sb
      .from("plays")
      .upsert(
        { player_id: data.playerId, puzzle_date: data.date, game: data.game },
        { onConflict: "player_id,puzzle_date,game", ignoreDuplicates: true },
      );
    if (upErr) throw upErr;
    const { data: play } = await sb
      .from("plays")
      .select("*")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .maybeSingle();
    return { play };
  });

export const submitPlay = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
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
      z
        .object({
          playerId: z.string().uuid(),
          date: dateSchema,
          game: gameSchema,
          solved: z.boolean(),
          mistakes: z.number().int().min(0).max(50),
          hintsUsed: z.number().int().min(0).max(200),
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
          gaveUp: z.boolean(),
          raw: z.unknown().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    assertNotFuture(data.date);
    const sb = await admin();
    await sb.from("players").upsert({ id: data.playerId }, { onConflict: "id" });

    // Obstoječi zapis: rezultat dneva je dokončen (rešeno ali vdaja).
    const { data: existing } = await sb
      .from("plays")
      .select("solved, gave_up, started_at, duration_ms, penalty_ms, hints_used")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .maybeSingle();

    const locked = !!(existing && (existing.solved || existing.gave_up));

    // Kazen se vedno izračuna na strežniku (30 s na namig).
    let effDuration = data.durationMs;
    let effPenalty = data.hintsUsed * 30_000;

    if (locked) {
      effDuration = existing!.duration_ms ?? 0;
      effPenalty = existing!.penalty_ms ?? 0;
    } else {
      // Čas ne more biti krajši od dejansko pretečenega časa na strežniku.
      if (existing?.started_at) {
        const serverElapsed = Math.max(0, Date.now() - Date.parse(existing.started_at));
        effDuration = Math.max(0, Math.min(data.durationMs, serverElapsed + 2000));
      } else {
        effDuration = Math.max(0, data.durationMs);
      }

      const { error } = await sb.from("plays").upsert(
        {
          player_id: data.playerId,
          puzzle_date: data.date,
          game: data.game as "povezave" | "casovnica" | "vijuga" | "flux" | "planinka" | "odmev",
          solved: data.solved,
          mistakes: data.mistakes,
          hints_used: data.hintsUsed,
          duration_ms: effDuration,
          penalty_ms: effPenalty,
          gave_up: data.gaveUp,
          completed_at: new Date().toISOString(),
          raw: (data.raw ?? null) as never,
        },
        { onConflict: "player_id,puzzle_date,game" },
      );
      if (error) throw error;
    }

    const totalMs = effDuration + effPenalty;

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
    let rank = 0;
    let slowerCount = 0;
    let fastestMs = 0;
    let medianMs = 0;
    let avgMs = 0;
    let noHintsPct = 0;
    if (solvedCount > 0) {
      slowerCount = times.filter((t) => t > totalMs).length;
      percentileFaster = Math.round((slowerCount / solvedCount) * 100);
      rank = times.filter((t) => t < totalMs).length + 1;
      fastestMs = times[0];
      medianMs = times[Math.floor(times.length / 2)];
      avgMs = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      noHintsPct = Math.round(
        (rows.filter((r) => (r.hints_used ?? 0) === 0).length / rows.length) * 100,
      );
    }
    const { peerPercentile } = await import("./percentile.server");
    const pct = await peerPercentile(sb, {
      date: data.date,
      game: data.game,
      totalMs,
      todayTimes: times,
    });
    percentileFaster = pct.percentileFaster;
    const percentileSampleSize = pct.sampleSize;

    // Total attempts today (any player) for this game
    const { count: attempts } = await sb
      .from("plays")
      .select("*", { count: "exact", head: true })
      .eq("puzzle_date", data.date)
      .eq("game", data.game);
    return {
      ok: true,
      locked,
      totalMs,
      hintsUsed: locked ? (existing!.hints_used ?? 0) : data.hintsUsed,
      solvedCount,
      percentileFaster,
      percentileSampleSize,

      slowerCount,
      rank,
      fastestMs,
      medianMs,
      avgMs,
      noHintsPct,
      totalAttempts: attempts ?? 0,
      earlyBird: solvedCount < 50,
      usedNoHints: (locked ? (existing!.hints_used ?? 0) : data.hintsUsed) === 0,
    };
  });

export const getStreak = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: s } = await sb
      .from("streaks")
      .select("*")
      .eq("player_id", data.playerId)
      .maybeSingle();
    return {
      current: s?.current_streak ?? 0,
      longest: s?.longest_streak ?? 0,
      freezesLeft: s?.freezes_left ?? 1,
      lastPerfect: s?.last_perfect_date ?? null,
    };
  });

export const finalizeDay = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string }) =>
    z.object({ playerId: z.string().uuid(), date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: plays } = await sb
      .from("plays")
      .select("game, solved")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date);
    const solvedGames = new Set((plays ?? []).filter((p) => p.solved).map((p) => p.game as string));
    const perfect = DAILY_GAMES.every((g) => solvedGames.has(g));
    if (!perfect) return { perfect: false };

    const { data: s } = await sb
      .from("streaks")
      .select("*")
      .eq("player_id", data.playerId)
      .maybeSingle();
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
    await sb.from("streaks").upsert(
      {
        player_id: data.playerId,
        current_streak: current,
        longest_streak: longest,
        last_perfect_date: data.date,
        freezes_left: s?.freezes_left ?? 1,
        freezes_week: s?.freezes_week ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "player_id" },
    );

    return { perfect: true, current, longest };
  });

export const getDayStats = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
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

/** Uredniška misel dneva — vrne { occasion, note } za dani datum (letno ponavljajoče po MM-DD). */
export const getEditorialNote = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    const sb = await admin();
    const md = data.date.slice(5); // MM-DD
    const { data: row } = await sb
      .from("editorial_notes" as "praise_lines")
      .select("*")
      .eq("md" as never, md)
      .maybeSingle();
    if (!row) return null;
    const r = row as unknown as {
      md: string;
      tag: string | null;
      occasion: string;
      note: string;
      theme: string | null;
    };
    return { md: r.md, tag: r.tag, occasion: r.occasion, note: r.note, theme: r.theme };
  });

/** Slika dneva — če je za dani datum naložena, nadomesti uredniško misel. */
export const getDailyVisual = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    const { fetchDailyVisual } = await import("./visuals.server");
    return fetchDailyVisual(data.date);
  });

/**
 * Statistika za že zaključeno uganko (brez pisanja). Uporablja se, ko igralec
 * ponovno odpre rešeno uganko — zaključna kartica prikaže svež percentil.
 */
export const getPlayResult = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId: string; date: string; game: string }) =>
    z
      .object({ playerId: z.string().uuid(), date: dateSchema, game: gameSchema })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: play } = await sb
      .from("plays")
      .select("solved, gave_up, mistakes, hints_used, duration_ms, penalty_ms")
      .eq("player_id", data.playerId)
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .maybeSingle();
    if (!play) return null;

    const totalMs = (play.duration_ms ?? 0) + (play.penalty_ms ?? 0);
    const { data: peers } = await sb
      .from("plays")
      .select("duration_ms, penalty_ms, hints_used")
      .eq("puzzle_date", data.date)
      .eq("game", data.game)
      .eq("solved", true);
    const rows = peers ?? [];
    const times = rows.map((r) => (r.duration_ms ?? 0) + (r.penalty_ms ?? 0)).sort((a, b) => a - b);
    const solvedCount = times.length;
    let percentileFaster = 0;
    let rank = 0;
    let slowerCount = 0;
    let fastestMs = 0;
    let medianMs = 0;
    let avgMs = 0;
    let noHintsPct = 0;
    if (solvedCount > 0) {
      slowerCount = times.filter((t) => t > totalMs).length;
      percentileFaster = Math.round((slowerCount / solvedCount) * 100);
      rank = times.filter((t) => t < totalMs).length + 1;
      fastestMs = times[0];
      medianMs = times[Math.floor(times.length / 2)];
      avgMs = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      noHintsPct = Math.round(
        (rows.filter((r) => (r.hints_used ?? 0) === 0).length / rows.length) * 100,
      );
    }
    const { peerPercentile } = await import("./percentile.server");
    const pct = await peerPercentile(sb, {
      date: data.date,
      game: data.game,
      totalMs,
      todayTimes: times,
    });
    percentileFaster = pct.percentileFaster;
    const { count: attempts } = await sb
      .from("plays")
      .select("*", { count: "exact", head: true })
      .eq("puzzle_date", data.date)
      .eq("game", data.game);

    return {
      solved: !!play.solved,
      gaveUp: !!play.gave_up,
      mistakes: play.mistakes ?? 0,
      hintsUsed: play.hints_used ?? 0,
      totalMs,
      solvedCount,
      percentileFaster,
      percentileSampleSize: pct.sampleSize,

      slowerCount,
      rank,
      fastestMs,
      medianMs,
      avgMs,
      noHintsPct,
      totalAttempts: attempts ?? 0,
      earlyBird: false,
      usedNoHints: (play.hints_used ?? 0) === 0,
    };
  });

/**
 * Percentil za celoten dan (5/5): kolikšen delež igralcev, ki so danes rešili vse
 * dnevne igre, je bil počasnejši od podanega skupnega časa.
 */
export const getDayTotalPercentile = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; totalMs: number }) =>
    z.object({ date: dateSchema, totalMs: z.number().int().nonnegative() }).parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: rows } = await sb
      .from("plays")
      .select("player_id, game, solved, duration_ms, penalty_ms")
      .eq("puzzle_date", data.date)
      .eq("solved", true);

    const byPlayer = new Map<string, Map<string, number>>();
    for (const r of rows ?? []) {
      const pid = r.player_id as string;
      let m = byPlayer.get(pid);
      if (!m) {
        m = new Map();
        byPlayer.set(pid, m);
      }
      m.set(r.game as string, (r.duration_ms ?? 0) + (r.penalty_ms ?? 0));
    }

    const totals: number[] = [];
    for (const m of byPlayer.values()) {
      if (!DAILY_GAMES.every((g) => m.has(g))) continue;
      let sum = 0;
      for (const g of DAILY_GAMES) sum += m.get(g) ?? 0;
      totals.push(sum);
    }

    if (totals.length < 5) return { percentileFaster: null as number | null, sampleSize: totals.length };
    const slower = totals.filter((t) => t > data.totalMs).length;
    return {
      percentileFaster: Math.round((slower / totals.length) * 100),
      sampleSize: totals.length,
    };
  });
