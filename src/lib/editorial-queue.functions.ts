// Uredniška čakalnica — admin strežniške funkcije. Vsaka najprej preveri admin dostop.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DATE_RE, parseImport } from "./editorial-queue";

const date = z.string().regex(DATE_RE);

async function ctx() {
  const { requireAdmin } = await import("@/lib/admin-auth.server");
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const S = await import("./editorial-queue.server");
  return { sb: supabaseAdmin, S };
}

export const adminQueueWeek = createServerFn({ method: "POST" })
  .inputValidator((d: { from: string }) => z.object({ from: date }).parse(d))
  .handler(async ({ data }) => {
    const { sb, S } = await ctx();
    return S.loadWeek(sb, data.from);
  });

export const adminQueueImport = createServerFn({ method: "POST" })
  .inputValidator((d: { json: string; dryRun: boolean }) =>
    z.object({ json: z.string().min(2).max(400_000), dryRun: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, S } = await ctx();
    let raw: unknown;
    try {
      raw = JSON.parse(data.json);
    } catch {
      return { rows: [], errors: ["To ni veljaven JSON."], written: false };
    }
    const parsed = parseImport(raw);
    // Ob kakršnikoli napaki ne zapišemo ničesar.
    const dry = data.dryRun || parsed.errors.length > 0;
    const rows = await S.importPayloads(sb, parsed.items, dry);
    return { rows, errors: parsed.errors, written: !dry };
  });

export const adminQueueSetReview = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      date: string;
      scope: "games" | "tasks";
      key: string;
      status: "kept" | "verified" | "reviewed" | "skipped" | null;
      note?: string;
    }) =>
      z
        .object({
          date,
          scope: z.enum(["games", "tasks"]),
          key: z.string().min(1).max(160),
          status: z.enum(["kept", "verified", "reviewed", "skipped"]).nullable(),
          note: z.string().max(500).optional(),
        })
        .parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, S } = await ctx();
    return S.setReview(sb, data);
  });

export const adminQueueScheduleSong = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      date: string;
      itunesId: number;
      hint: string;
      clipStartMs: number;
      auditioned: boolean;
      candidate?: number | null;
    }) =>
      z
        .object({
          date,
          itunesId: z.number().int().positive(),
          hint: z.string().trim().min(1).max(120),
          clipStartMs: z.number().int().min(0).max(600_000),
          auditioned: z.boolean(),
          candidate: z.number().int().min(0).max(4).nullable().optional(),
        })
        .parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, S } = await ctx();
    return S.scheduleSong(sb, data);
  });

export const adminQueueApproveQuote = createServerFn({ method: "POST" })
  .inputValidator((d: { date: string }) => z.object({ date }).parse(d))
  .handler(async ({ data }) => {
    const { sb, S } = await ctx();
    return S.approveQuote(sb, data.date);
  });
