/**
 * Strežniške funkcije za admin analitiko. Vse agregacije tečejo v bazi
 * (SECURITY DEFINER poizvedbe), dostop pa je omejen na administratorja.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function guardedAdmin() {
  const { requireAnalyticsAdmin } = await import("@/lib/analytics-admin.server");
  await requireAnalyticsAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Rpc = (name: string, args?: Record<string, unknown>) => Promise<Json>;

function rpcRunner(sb: Awaited<ReturnType<typeof guardedAdmin>>): Rpc {
  return async (name, args) => {
    const { data, error } = await sb.rpc(name as never, (args ?? {}) as never);
    if (error) {
      console.warn("[analytics]", name, error.message);
      return null;
    }
    return (data ?? null) as Json;
  };
}

function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Vse plošče v enem klicu: obiskanost, analitika in statistika skupaj. */
export const adminAnalyticsDashboard = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; windowDays?: number; includeInternal?: boolean }) =>
    z
      .object({
        date: dateSchema,
        windowDays: z.number().int().min(1).max(180).optional(),
        includeInternal: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await guardedAdmin();
    const rpc = rpcRunner(sb);
    const day = data.date;
    const windowDays = data.windowDays ?? 28;
    const from = shiftDay(day, -(windowDays - 1));
    const inc = data.includeInternal === true;

    const [
      overview,
      dailyFive,
      homepageDaily,
      cardPerformance,
      funnel,
      sources,
      routes,
      siteHosts,
      technicalHealth,
      dataQuality,
      realtime,
      errorLog,
    ] = await Promise.all([
      rpc("analytics_daily_overview", { p_day: day, p_include_internal: inc }),
      rpc("analytics_daily_five", { p_day: day, p_include_internal: inc }),
      rpc("analytics_homepage_daily", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_card_performance", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_funnel", { p_from: day, p_to: day, p_include_internal: inc }),
      rpc("analytics_traffic_sources", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_routes", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_site_hosts", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_technical_health", { p_from: from, p_to: day, p_include_internal: inc }),
      rpc("analytics_data_quality"),
      rpc("analytics_realtime"),
      rpc("analytics_error_log", {
        p_from: from,
        p_to: day,
        p_include_internal: true,
        p_limit: 300,
      }),
    ]);

    const { data: metricDefs } = await sb
      .from("metric_definitions" as never)
      .select("*")
      .order("metric_key" as never);
    const { data: alerts } = await sb
      .from("analytics_alerts" as never)
      .select("*")
      .order("created_at" as never, { ascending: false })
      .limit(50);
    const { count: internalEvents } = await sb
      .from("analytics_events" as never)
      .select("*", { count: "exact", head: true })
      .eq("analytics_day" as never, day as never)
      .eq("is_internal" as never, true as never);
    const { count: allEvents } = await sb
      .from("analytics_events" as never)
      .select("*", { count: "exact", head: true })
      .eq("analytics_day" as never, day as never);

    const { data: rawRows } = await sb
      .from("analytics_events" as never)
      .select("environment, is_internal, event_name")
      .eq("analytics_day" as never, day as never)
      .limit(5000);
    const rawMap = new Map<string, { environment: string; is_internal: boolean; events: number }>();
    for (const r of (rawRows ?? []) as unknown as Array<Record<string, unknown>>) {
      const env = String(r["environment"] ?? "?");
      const internal = r["is_internal"] === true;
      const key = `${env}|${internal}`;
      const cur = rawMap.get(key) ?? { environment: env, is_internal: internal, events: 0 };
      cur.events += 1;
      rawMap.set(key, cur);
    }
    const rawDiag = [...rawMap.values()].sort((a, b) => b.events - a.events);

    const { data: feedback, error: feedbackError } = await sb
      .from("puzzle_feedback" as never)
      .select(
        "game_key, edition_date, difficulty_rating, enjoyment_rating, issue_report_type, is_internal, submitted_at",
      )
      .gte("edition_date" as never, from)
      .lte("edition_date" as never, day)
      .order("submitted_at" as never, { ascending: false })
      .limit(2000);
    if (feedbackError) console.warn("[analytics] feedback", feedbackError.message);

    return {
      day,
      from,
      windowDays,
      includeInternal: inc,
      errorLog: (errorLog ?? []) as Json[],
      overview,

      dailyFive,
      homepageDaily: homepageDaily ?? [],
      cardPerformance: cardPerformance ?? [],
      funnel,
      sources: sources ?? [],
      routes: routes ?? [],
      siteHosts: siteHosts ?? [],
      technicalHealth,
      dataQuality,
      realtime,
      metricDefinitions: (metricDefs ?? []) as Json[],
      alerts: (alerts ?? []) as Json[],
      feedback: (feedback ?? []) as Json[],
      diagnostics: {
        events_total: allEvents ?? 0,
        events_internal: internalEvents ?? 0,
        events_counted: (allEvents ?? 0) - (internalEvents ?? 0),
        raw: (rawDiag ?? []) as Json[],
      },
    };
  });

/** Kdaj ljudje igrajo: časovna okna (15/30/60 min) in dnevi v tednu. */
export const adminAnalyticsPlayTimes = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { from: string; to: string; slotMinutes?: number; includeInternal?: boolean }) =>
      z
        .object({
          from: dateSchema,
          to: dateSchema,
          slotMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
          includeInternal: z.boolean().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await guardedAdmin();
    const playTimes = await rpcRunner(sb)("analytics_play_times", {
      p_from: data.from,
      p_to: data.to,
      p_include_internal: data.includeInternal === true,
      p_slot_minutes: data.slotMinutes ?? 60,
    });
    return { playTimes };
  });

/** Samo sprotni promet — ločeno, ker se osvežuje pogosteje. */
export const adminAnalyticsRealtime = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await guardedAdmin();
  const realtime = await rpcRunner(sb)("analytics_realtime");
  return { realtime };
});

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\n");
}

const EXPORT_KINDS = [
  "dnevni_pregled",
  "naslovnica",
  "kartice",
  "igre",
  "viri",
  "poti",
  "retencija",
  "tehnicno",
  "kakovost",
  "napake",
] as const;

/** Izvoz v CSV. Nemerjene vrednosti ostanejo prazne, nikoli 0. */
export const adminAnalyticsExport = createServerFn({ method: "POST" })
  .inputValidator((data: { kind: string; from: string; to: string }) =>
    z
      .object({
        kind: z.enum(EXPORT_KINDS),
        from: dateSchema,
        to: dateSchema,
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const sb = await guardedAdmin();
    const rpc = rpcRunner(sb);
    const { kind, from, to } = data;
    let rows: Array<Record<string, unknown>> = [];

    if (kind === "naslovnica") {
      rows = ((await rpc("analytics_homepage_daily", { p_from: from, p_to: to })) ?? []) as Array<
        Record<string, unknown>
      >;
    } else if (kind === "kartice") {
      rows = ((await rpc("analytics_card_performance", { p_from: from, p_to: to })) ?? []) as Array<
        Record<string, unknown>
      >;
    } else if (kind === "viri") {
      rows = ((await rpc("analytics_traffic_sources", { p_from: from, p_to: to })) ?? []) as Array<
        Record<string, unknown>
      >;
    } else if (kind === "poti") {
      rows = ((await rpc("analytics_routes", { p_from: from, p_to: to })) ?? []) as Array<
        Record<string, unknown>
      >;
    } else if (kind === "retencija") {
      rows = ((await rpc("analytics_retention", { p_from: from, p_to: to })) ?? []) as Array<
        Record<string, unknown>
      >;
    } else if (kind === "dnevni_pregled") {
      const out: Array<Record<string, unknown>> = [];
      for (let d = from; d <= to; d = shiftDay(d, 1)) {
        const row = (await rpc("analytics_daily_overview", { p_day: d })) as Record<
          string,
          unknown
        > | null;
        if (row) out.push(row);
      }
      rows = out;
    } else if (kind === "igre") {
      const out: Array<Record<string, unknown>> = [];
      const games = ["povezave", "casovnica", "vijuga", "odmev", "planinka", "preklop"];
      for (const g of games) {
        const row = (await rpc("analytics_game_window", {
          p_game: g,
          p_from: from,
          p_to: to,
        })) as Record<string, unknown> | null;
        if (row) out.push(row);
      }
      rows = out;
    } else if (kind === "tehnicno") {
      const row = (await rpc("analytics_technical_health", { p_from: from, p_to: to })) as Record<
        string,
        unknown
      > | null;
      rows = row ? [row] : [];
    } else if (kind === "napake") {
      rows = ((await rpc("analytics_error_log", {
        p_from: from,
        p_to: to,
        p_include_internal: true,
        p_limit: 2000,
      })) ?? []) as Array<Record<string, unknown>>;
    } else if (kind === "kakovost") {
      const row = (await rpc("analytics_data_quality")) as Record<string, unknown> | null;
      rows = row ? [row] : [];
    }

    return {
      filename: `top5ob5-${kind}-${from}_${to}.csv`,
      csv: toCsv(rows),
      rowCount: rows.length,
    };
  });
