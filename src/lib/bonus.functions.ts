// Server functions for optional (bonus) games: visibility + crossword library.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const variantSchema = z.enum(["mini", "midi", "skandi"]);
const optionalKeySchema = z.enum(["flux", "mini", "midi", "skandi"]);

/** Public: which optional games are visible on a given date. */
export const getOptionalVisibility = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    const { loadOptionalSettings, isVisibleOn } = await import("./bonus.server");
    const settings = await loadOptionalSettings();
    const visible: Record<string, boolean> = {};
    for (const s of settings) visible[s.game_key] = isVisibleOn(s, data.date);
    return { visible };
  });

/** Public: crossword for a date (null → app falls back to the built-in default). */
export const getCrossword = createServerFn({ method: "POST" })
  .inputValidator((data: { variant: string; date: string }) =>
    z.object({ variant: variantSchema, date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const { crosswordForDate, loadOptionalSettings, isVisibleOn } = await import("./bonus.server");
    const settings = await loadOptionalSettings();
    const s = settings.find((x) => x.game_key === data.variant);
    if (s && !isVisibleOn(s, data.date)) return { hidden: true as const, puzzle: null };
    const puzzle = await crosswordForDate(data.variant, data.date);
    return { hidden: false as const, puzzle };
  });

/* ============================ ADMIN ============================ */

export const adminOptionalSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./admin-auth.server");
  await requireAdmin();
  const { loadOptionalSettings } = await import("./bonus.server");
  return { settings: await loadOptionalSettings() };
});

export const adminSaveOptionalSetting = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { gameKey: string; isVisible: boolean; weekdays: number[]; dates: string[] }) =>
      z
        .object({
          gameKey: optionalKeySchema,
          isVisible: z.boolean(),
          weekdays: z.array(z.number().int().min(1).max(7)).max(7),
          dates: z.array(dateSchema).max(400),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { saveOptionalSetting } = await import("./bonus.server");
    return saveOptionalSetting(data);
  });

export const adminListCrosswords = createServerFn({ method: "POST" })
  .inputValidator((data: { variant?: string }) =>
    z.object({ variant: variantSchema.optional() }).parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { listCrosswords } = await import("./bonus.server");
    return { items: await listCrosswords(data.variant) };
  });

export const adminImportCrosswords = createServerFn({ method: "POST" })
  .inputValidator((data: { json: string }) =>
    z.object({ json: z.string().min(2).max(2_000_000) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { normalizeCrossword, importCrosswords } = await import("./bonus.server");

    let parsed: unknown;
    try {
      parsed = JSON.parse(data.json);
    } catch {
      throw new Error("Neveljaven JSON.");
    }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const rows: Array<Record<string, unknown>> = [];
    const errors: string[] = [];
    const labels: string[] = [];
    list.forEach((raw, i) => {
      const res = normalizeCrossword(raw);
      if ("error" in res) errors.push(`#${i + 1}: ${res.error}`);
      else {
        rows.push(res.row);
        labels.push(res.label);
      }
    });
    if (!rows.length) return { inserted: 0, labels, errors };
    const out = await importCrosswords(rows);
    return { inserted: out.inserted, labels, errors: [...errors, ...out.errors] };
  });

export const adminDeleteCrossword = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { deleteCrossword } = await import("./bonus.server");
    return deleteCrossword(data.id);
  });

export const adminSetCrosswordDate = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; date: string | null }) =>
    z.object({ id: z.string().uuid(), date: dateSchema.nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { setCrosswordDate } = await import("./bonus.server");
    return setCrosswordDate(data.id, data.date);
  });
