/**
 * Varen vnos dogodkov analitike.
 *
 * Pot je javna (zunanji klicatelj = brskalnik igralca), zato je vsa varnost
 * v tem obravnavalniku:
 * - dovoljena imena dogodkov (allowlist),
 * - sanitizacija in omejitev velikosti lastnosti,
 * - zaupljiv strežniški čas prejema,
 * - preprečene podvojitve po event_id (idempotentno ob ponovnih poskusih),
 * - omejevanje prekomernih zahtev,
 * - ločevanje produkcije, staginga in razvoja.
 *
 * Javni odjemalci NE morejo brati surove analitike (RLS + brez grantov).
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  isAllowedEvent,
  FORBIDDEN_PROPERTY_KEYS,
  MAX_BATCH_EVENTS,
  MAX_PAYLOAD_BYTES,
  MAX_PROPERTY_KEYS,
  MAX_PROPERTY_STRING_LENGTH,
} from "@/lib/analytics/events";
import { canonicalGameKey, countsTowardDailyGoal } from "@/lib/analytics/catalog";
import { getPuzzleDate } from "@/lib/time";

const eventSchema = z.object({
  eventId: z.string().uuid(),
  eventName: z.string().min(1).max(64),
  occurredAtClient: z.string().max(40).optional().nullable(),
  pagePath: z.string().max(200).optional().nullable(),
  pageTitle: z.string().max(200).optional().nullable(),
  gameKey: z.string().max(40).optional().nullable(),
  puzzleId: z.string().max(120).optional().nullable(),
  puzzleNumber: z.number().int().min(0).max(100000).optional().nullable(),
  editionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  attemptId: z.string().uuid().optional().nullable(),
  attemptMode: z.enum(["canonical", "replay"]).optional(),
  properties: z.record(z.string(), z.unknown()).optional().default({}),
});

const envelopeSchema = z.object({
  sessionId: z.string().uuid(),
  anonymousId: z.string().uuid().nullable().optional(),
  userId: z.string().uuid().nullable().optional(),
  analyticsDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  landingPage: z.string().max(200).nullable().optional(),
  referrerDomain: z.string().max(200).nullable().optional(),
  utm: z
    .object({
      source: z.string().max(100).optional(),
      medium: z.string().max(100).optional(),
      campaign: z.string().max(100).optional(),
      content: z.string().max(100).optional(),
    })
    .optional()
    .default({}),
  environment: z.enum(["production", "staging", "development"]).default("production"),
  siteHost: z.string().max(120).nullable().optional(),
  appVersion: z.string().max(40).optional().nullable(),
  deviceCategory: z.string().max(20).optional().nullable(),
  operatingSystem: z.string().max(20).optional().nullable(),
  browserFamily: z.string().max(20).optional().nullable(),
  viewportGroup: z.string().max(20).optional().nullable(),
  consentMode: z.string().max(40).optional().nullable(),
  isInternal: z.boolean().optional().default(false),
  session: z
    .object({
      startedAt: z.string().max(40).optional(),
      lastActivityAt: z.string().max(40).optional(),
      activeMs: z
        .number()
        .int()
        .min(0)
        .max(24 * 3600 * 1000)
        .optional(),
      pageviews: z.number().int().min(0).max(10000).optional(),
      interactions: z.number().int().min(0).max(100000).optional(),
      gameStarts: z.number().int().min(0).max(1000).optional(),
      gameCompletions: z.number().int().min(0).max(1000).optional(),
      maxScrollDepth: z.number().int().min(0).max(100).optional(),
      isNewVisitor: z.boolean().optional(),
      exitPage: z.string().max(200).optional(),
    })
    .optional()
    .default({}),
  events: z.array(eventSchema).min(1).max(MAX_BATCH_EVENTS),
});

/** Najboljši možni (best-effort) omejevalnik v pomnilniku delavca. */
const rateBuckets = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_EVENTS_PER_MIN = 400;

function rateLimited(key: string, incoming: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.windowStart > 60_000) {
    rateBuckets.set(key, { count: incoming, windowStart: now });
    if (rateBuckets.size > 5000) rateBuckets.clear();
    return false;
  }
  bucket.count += incoming;
  return bucket.count > RATE_LIMIT_EVENTS_PER_MIN;
}

function sanitizeProperties(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  let keys = 0;
  for (const [rawKey, value] of Object.entries(input ?? {})) {
    if (keys >= MAX_PROPERTY_KEYS) break;
    const key = rawKey.slice(0, 60);
    const lower = key.toLowerCase();
    if (FORBIDDEN_PROPERTY_KEYS.some((f) => lower.includes(f))) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === "string") out[key] = value.slice(0, MAX_PROPERTY_STRING_LENGTH);
    else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "boolean") out[key] = value;
    else if (Array.isArray(value)) {
      out[key] = value
        .slice(0, 20)
        .filter((v) => typeof v === "string" || typeof v === "number" || typeof v === "boolean")
        .map((v) => (typeof v === "string" ? v.slice(0, 120) : v));
    } else continue;
    keys += 1;
  }
  return out;
}

function analyticsDayFor(iso: string): string {
  return getPuzzleDate(new Date(iso));
}

type NumericProp = number | null;
function num(props: Record<string, unknown>, key: string): NumericProp {
  const v = props[key];
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}

interface AttemptAccumulator {
  identityKey: string;
  anonymousId: string | null;
  userId: string | null;
  gameKey: string;
  puzzleId: string;
  puzzleNumber: number | null;
  editionDate: string;
  analyticsDay: string;
  isDaily: boolean;
  attemptMode: "canonical" | "replay";
  started: boolean;
  startedAt: string | null;
  completed: boolean;
  completedAt: string | null;
  lastActivityAt: string;
  actionDelta: number;
  mistakeDelta: number;
  hintDelta: number;
  resumeDelta: number;
  activeDurationMs: number | null;
  wallDurationMs: number | null;
  solutionUsed: boolean;
  exitStage: string | null;
  earlyExit: boolean | null;
  exited: boolean;
  completionPosition: number | null;
  sessionId: string;
  environment: string;
  isInternal: boolean;
}

export const Route = createFileRoute("/api/public/track")({
  server: {
    handlers: {
      OPTIONS: async () =>
        new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "POST, OPTIONS",
            "access-control-allow-headers": "content-type",
          },
        }),
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > MAX_PAYLOAD_BYTES) {
          return new Response("Payload too large", { status: 413 });
        }
        let envelope: z.infer<typeof envelopeSchema>;
        try {
          envelope = envelopeSchema.parse(JSON.parse(raw));
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        const identityKey = envelope.anonymousId
          ? `anon:${envelope.anonymousId}`
          : envelope.userId
            ? `user:${envelope.userId}`
            : `session:${envelope.sessionId}`;

        if (rateLimited(identityKey, envelope.events.length)) {
          return new Response("Rate limited", { status: 429 });
        }

        const receivedAt = new Date().toISOString();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const sb = supabaseAdmin;

        const accepted = envelope.events.filter((e) => isAllowedEvent(e.eventName));
        if (accepted.length === 0)
          return Response.json({ ok: true, stored: 0, rejected: envelope.events.length });

        const rows = accepted.map((e) => {
          const canonical = canonicalGameKey(e.gameKey ?? null);
          const occurred = e.occurredAtClient ?? receivedAt;
          return {
            event_id: e.eventId,
            event_name: e.eventName,
            event_schema_version: 1,
            occurred_at_client: occurred,
            received_at_server: receivedAt,
            analytics_day: analyticsDayFor(receivedAt),
            session_id: envelope.sessionId,
            anonymous_id: envelope.anonymousId ?? null,
            user_id: envelope.userId ?? null,
            identity_key: identityKey,
            page_path: e.pagePath ?? null,
            page_title: e.pageTitle ?? null,
            referrer_domain: envelope.referrerDomain ?? null,
            landing_page: envelope.landingPage ?? null,
            utm_source: envelope.utm.source ?? null,
            utm_medium: envelope.utm.medium ?? null,
            utm_campaign: envelope.utm.campaign ?? null,
            utm_content: envelope.utm.content ?? null,
            game_key: canonical,
            puzzle_id: e.puzzleId ?? null,
            puzzle_number: e.puzzleNumber ?? null,
            edition_date: e.editionDate ?? null,
            attempt_id: e.attemptId ?? null,
            is_daily: canonical ? countsTowardDailyGoal(canonical) : null,
            environment: envelope.environment,
            site_host: envelope.siteHost ?? null,
            app_version: envelope.appVersion ?? null,
            device_category: envelope.deviceCategory ?? null,
            operating_system: envelope.operatingSystem ?? null,
            browser_family: envelope.browserFamily ?? null,
            viewport_group: envelope.viewportGroup ?? null,
            consent_mode: envelope.consentMode ?? null,
            is_internal: envelope.isInternal,
            properties: sanitizeProperties(e.properties ?? {}),
          };
        });

        // Idempotentno: podvojeni event_id se tiho preskoči.
        const { error: insertError } = await sb
          .from("analytics_events" as "praise_lines")
          .upsert(rows as never, { onConflict: "event_id", ignoreDuplicates: true });
        if (insertError) {
          console.error("[track] insert failed", insertError);
          return new Response("Storage error", { status: 500 });
        }

        // Seja
        const s = envelope.session ?? {};
        await sb.from("analytics_sessions" as "praise_lines").upsert(
          {
            session_id: envelope.sessionId,
            identity_key: identityKey,
            anonymous_id: envelope.anonymousId ?? null,
            user_id: envelope.userId ?? null,
            started_at: s.startedAt ?? receivedAt,
            last_activity_at: receivedAt,
            analytics_day: analyticsDayFor(s.startedAt ?? receivedAt),
            landing_page: envelope.landingPage ?? null,
            exit_page: s.exitPage ?? null,
            referrer_domain: envelope.referrerDomain ?? null,
            utm_source: envelope.utm.source ?? null,
            utm_medium: envelope.utm.medium ?? null,
            utm_campaign: envelope.utm.campaign ?? null,
            utm_content: envelope.utm.content ?? null,
            device_category: envelope.deviceCategory ?? null,
            operating_system: envelope.operatingSystem ?? null,
            browser_family: envelope.browserFamily ?? null,
            viewport_group: envelope.viewportGroup ?? null,
            environment: envelope.environment,
            site_host: envelope.siteHost ?? null,
            is_internal: envelope.isInternal,
            active_duration_ms: s.activeMs ?? null,
            pageview_count: s.pageviews ?? 0,
            meaningful_interaction_count: s.interactions ?? 0,
            game_start_count: s.gameStarts ?? 0,
            game_completion_count: s.gameCompletions ?? 0,
            max_scroll_depth: s.maxScrollDepth ?? null,
            is_engaged:
              (s.activeMs ?? 0) >= 10_000 ||
              (s.maxScrollDepth ?? 0) >= 25 ||
              (s.interactions ?? 0) > 0 ||
              (s.gameStarts ?? 0) > 0,
            produced_5of5: accepted.some((e) => e.eventName === "daily_5of5_completed"),
            is_new_visitor: s.isNewVisitor ?? null,
          } as never,
          { onConflict: "session_id" },
        );

        // Življenjski cikel poskusov reševanja
        const accumulators = new Map<string, AttemptAccumulator>();
        for (const e of accepted) {
          const canonical = canonicalGameKey(e.gameKey ?? null);
          if (!canonical || !e.editionDate) continue;
          const mode: "canonical" | "replay" =
            e.attemptMode === "replay" || e.eventName === "replay_started" ? "replay" : "canonical";
          const key = `${canonical}|${e.editionDate}|${mode}`;
          const occurred = e.occurredAtClient ?? receivedAt;
          let acc = accumulators.get(key);
          if (!acc) {
            acc = {
              identityKey,
              anonymousId: envelope.anonymousId ?? null,
              userId: envelope.userId ?? null,
              gameKey: canonical,
              puzzleId: e.puzzleId ?? `${canonical}:${e.editionDate}`,
              puzzleNumber: e.puzzleNumber ?? null,
              editionDate: e.editionDate,
              analyticsDay: analyticsDayFor(occurred),
              isDaily: countsTowardDailyGoal(canonical),
              attemptMode: mode,
              started: false,
              startedAt: null,
              completed: false,
              completedAt: null,
              lastActivityAt: occurred,
              actionDelta: 0,
              mistakeDelta: 0,
              hintDelta: 0,
              resumeDelta: 0,
              activeDurationMs: null,
              wallDurationMs: null,
              solutionUsed: false,
              exitStage: null,
              earlyExit: null,
              exited: false,
              completionPosition: null,
              sessionId: envelope.sessionId,
              environment: envelope.environment,
              isInternal: envelope.isInternal,
            };
            accumulators.set(key, acc);
          }
          if (e.puzzleId) acc.puzzleId = e.puzzleId;
          if (e.puzzleNumber != null) acc.puzzleNumber = e.puzzleNumber;
          if (occurred > acc.lastActivityAt) acc.lastActivityAt = occurred;

          const props = sanitizeProperties(e.properties ?? {});
          switch (e.eventName) {
            case "puzzle_started":
            case "replay_started":
              acc.started = true;
              if (!acc.startedAt || occurred < acc.startedAt) acc.startedAt = occurred;
              break;
            case "puzzle_action":
            case "puzzle_progress":
              acc.actionDelta += 1;
              break;
            case "puzzle_mistake":
              acc.mistakeDelta += 1;
              acc.actionDelta += 1;
              break;
            case "hint_revealed":
              acc.hintDelta += 1;
              if (props["solution"] === true || props["hint_kind"] === "solution")
                acc.solutionUsed = true;
              break;
            case "puzzle_resumed":
              acc.resumeDelta += 1;
              break;
            case "puzzle_exited":
              acc.exited = true;
              acc.exitStage =
                typeof props["exit_stage"] === "string"
                  ? (props["exit_stage"] as string)
                  : acc.exitStage;
              acc.earlyExit = props["early_exit"] === true ? true : (acc.earlyExit ?? false);
              acc.activeDurationMs = num(props, "active_ms") ?? acc.activeDurationMs;
              acc.wallDurationMs = num(props, "wall_ms") ?? acc.wallDurationMs;
              break;
            case "puzzle_completed":
              acc.completed = true;
              acc.completedAt = occurred;
              acc.activeDurationMs = num(props, "active_ms") ?? acc.activeDurationMs;
              acc.wallDurationMs = num(props, "wall_ms") ?? acc.wallDurationMs;
              acc.completionPosition = num(props, "position_in_daily_sequence");
              break;
            default:
              break;
          }
        }

        for (const acc of accumulators.values()) {
          try {
            await applyAttempt(sb, acc, receivedAt);
          } catch (err) {
            console.error("[track] attempt update failed", err);
          }
        }

        return Response.json({
          ok: true,
          stored: rows.length,
          rejected: envelope.events.length - rows.length,
        });
      },
    },
  },
});

type AdminClient = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

async function applyAttempt(sb: AdminClient, acc: AttemptAccumulator, receivedAt: string) {
  const table = sb.from("puzzle_attempts" as "praise_lines");
  let query = table
    .select("*")
    .eq("identity_key" as never, acc.identityKey as never)
    .eq("game_key" as never, acc.gameKey as never)
    .eq("edition_date" as never, acc.editionDate as never)
    .eq("attempt_mode" as never, acc.attemptMode as never);
  const { data: existingRows } = await query.limit(1);
  const existing = ((existingRows ?? [])[0] ?? null) as unknown as Record<string, unknown> | null;

  const base = {
    identity_key: acc.identityKey,
    anonymous_id: acc.anonymousId,
    user_id: acc.userId,
    puzzle_id: acc.puzzleId,
    game_key: acc.gameKey,
    puzzle_number: acc.puzzleNumber,
    edition_date: acc.editionDate,
    analytics_day: acc.analyticsDay,
    is_daily: acc.isDaily,
    attempt_mode: acc.attemptMode,
    source_session_id: acc.sessionId,
    environment: acc.environment,
    is_internal: acc.isInternal,
    last_activity_at: acc.lastActivityAt,
  };

  const prevActions = (existing?.["meaningful_action_count"] as number | null) ?? 0;
  const prevMistakes = (existing?.["mistake_count"] as number | null) ?? 0;
  const prevHints = (existing?.["hint_count"] as number | null) ?? 0;
  const prevResumes = (existing?.["resumed_count"] as number | null) ?? 0;

  const hintCount = prevHints + acc.hintDelta;
  const status = acc.completed
    ? "completed"
    : existing?.["status"] === "completed"
      ? "completed"
      : acc.exited
        ? "in_progress"
        : ((existing?.["status"] as string | undefined) ?? "started");

  const payload = {
    ...base,
    status,
    started_at: (existing?.["started_at"] as string | undefined) ?? acc.startedAt ?? receivedAt,
    completed_at: acc.completedAt ?? (existing?.["completed_at"] as string | null) ?? null,
    active_duration_ms:
      acc.activeDurationMs ?? (existing?.["active_duration_ms"] as number | null) ?? null,
    wall_duration_ms:
      acc.wallDurationMs ?? (existing?.["wall_duration_ms"] as number | null) ?? null,
    meaningful_action_count: prevActions + acc.actionDelta,
    mistake_count: prevMistakes + acc.mistakeDelta,
    hint_count: hintCount,
    used_hint: hintCount > 0,
    solution_used: acc.solutionUsed || ((existing?.["solution_used"] as boolean | null) ?? false),
    exit_stage: acc.exitStage ?? (existing?.["exit_stage"] as string | null) ?? null,
    early_exit: acc.earlyExit ?? (existing?.["early_exit"] as boolean | null) ?? null,
    resumed_count: prevResumes + acc.resumeDelta,
    completion_position_in_daily_sequence:
      acc.completionPosition ??
      (existing?.["completion_position_in_daily_sequence"] as number | null) ??
      null,
  };

  if (existing) {
    await table.update(payload as never).eq("attempt_id" as never, existing["attempt_id"] as never);
    return;
  }
  if (!acc.started && !acc.completed) return; // brez začetka ne ustvarjamo poskusa
  // Unikaten indeks je delen (samo attempt_mode='canonical'), zato upsert ne more
  // sklepati konflikta — vstavimo navadno vrstico, obstoječe pa smo že posodobili.
  const { error } = await table.insert(payload as never);
  if (error) console.error("[track] attempt insert failed", error.message);
}
