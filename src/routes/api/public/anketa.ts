/**
 * Javni vnos ankete o uganki (težavnost + všečnost).
 *
 * Pot je javna, zato je vsa varnost tukaj:
 * - stroga validacija (samo dovoljene vrednosti, brez prostega besedila),
 * - en zapis na igralca/igro/izdajo (naknadni odgovori ga dopolnijo),
 * - zaupljiv strežniški čas, ločevanje okolij in internega prometa,
 * - najboljši možni omejevalnik zahtev.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { canonicalGameKey } from "@/lib/analytics/catalog";
import { getPuzzleDate } from "@/lib/time";

const schema = z.object({
  sessionId: z.string().uuid().nullable().optional(),
  anonymousId: z.string().uuid().nullable().optional(),
  userId: z.string().uuid().nullable().optional(),
  gameKey: z.string().max(40),
  editionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  puzzleId: z.string().max(120).nullable().optional(),
  difficulty: z.enum(["too_easy", "just_right", "too_hard"]).nullable().optional(),
  enjoyment: z.enum(["love", "okay", "dislike"]).nullable().optional(),
  reason: z
    .enum(["unclear", "not_fun", "too_easy", "too_hard", "technical", "other"])
    .nullable()
    .optional(),
  environment: z.enum(["production", "staging", "development"]).default("production"),
  isInternal: z.boolean().default(false),
});

const buckets = new Map<string, { count: number; windowStart: number }>();
function rateLimited(key: string): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.windowStart > 60_000) {
    buckets.set(key, { count: 1, windowStart: now });
    if (buckets.size > 5000) buckets.clear();
    return false;
  }
  b.count += 1;
  return b.count > 30;
}

export const Route = createFileRoute("/api/public/anketa")({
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
        let input: z.infer<typeof schema>;
        try {
          input = schema.parse(await request.json());
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        const identityKey = input.anonymousId
          ? `anon:${input.anonymousId}`
          : input.userId
            ? `user:${input.userId}`
            : input.sessionId
              ? `session:${input.sessionId}`
              : null;
        if (!identityKey) return new Response("Invalid payload", { status: 400 });
        if (rateLimited(identityKey)) return new Response("Rate limited", { status: 429 });

        const gameKey = canonicalGameKey(input.gameKey);
        if (!gameKey) return new Response("Invalid payload", { status: 400 });

        const receivedAt = new Date().toISOString();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const table = () => supabaseAdmin.from("puzzle_feedback" as "praise_lines");

        const { data: existingRows } = await table()
          .select("id")
          .eq("identity_key" as never, identityKey as never)
          .eq("game_key" as never, gameKey as never)
          .eq("edition_date" as never, input.editionDate as never)
          .limit(1);
        const existing = ((existingRows ?? [])[0] ?? null) as { id?: string } | null;

        const patch: Record<string, unknown> = {};
        if (input.difficulty) patch["difficulty_rating"] = input.difficulty;
        if (input.enjoyment) patch["enjoyment_rating"] = input.enjoyment;
        if (input.reason) patch["issue_report_type"] = input.reason;

        if (existing?.id) {
          if (Object.keys(patch).length > 0) {
            const { error } = await table()
              .update(patch as never)
              .eq("id" as never, existing.id as never);
            if (error) {
              console.error("[anketa] update failed", error);
              return new Response("Storage error", { status: 500 });
            }
          }
          return Response.json({ ok: true });
        }

        const { error } = await table().insert({
          identity_key: identityKey,
          game_key: gameKey,
          puzzle_id: input.puzzleId ?? `${gameKey}:${input.editionDate}`,
          edition_date: input.editionDate,
          analytics_day: getPuzzleDate(new Date(receivedAt)),
          environment: input.environment,
          is_internal: input.isInternal,
          submitted_at: receivedAt,
          ...patch,
        } as never);
        if (error) {
          console.error("[anketa] insert failed", error);
          return new Response("Storage error", { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
