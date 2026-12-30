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

/**
 * Public: križanka za dan. Neobveznih ugank ne nadomeščamo — če za dan ni
 * načrtovana, vrnemo `hidden` in kartica se sploh ne prikaže.
 */
export const getCrossword = createServerFn({ method: "POST" })
  .inputValidator((data: { variant: string; date: string }) =>
    z.object({ variant: variantSchema, date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const { crosswordForDate } = await import("./bonus.server");
    const { disabledKeysFor } = await import("./availability.server");
    const { getPuzzleDate } = await import("./time");
    if (data.date < getPuzzleDate()) {
      const { isArchiveEnabled } = await import("./site-settings.server");
      if (!(await isArchiveEnabled())) return { hidden: true as const, puzzle: null };
    }
    const { assertAccess } = await import("./billing/access.server");
    await assertAccess({ kind: "game", key: data.variant, date: data.date });
    const disabled = await disabledKeysFor(data.date);
    if (disabled.includes(data.variant)) return { hidden: true as const, puzzle: null };
    const puzzle = await crosswordForDate(data.variant, data.date);
    if (!puzzle) return { hidden: true as const, puzzle: null };
    return { hidden: false as const, puzzle };
  });

/**
 * Public: katere neobvezne križanke so za dan res na voljo (vidne + načrtovane).
 * Vrne tudi id uganke, da naslovnica prepozna večdnevno isto uganko.
 */
export const getCrosswordAvailability = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    const { crosswordForDate } = await import("./bonus.server");
    const { disabledKeysFor } = await import("./availability.server");
    const disabled = await disabledKeysFor(data.date);
    const out: Record<string, string | null> = { mini: null, midi: null, skandi: null };
    for (const v of ["mini", "midi", "skandi"] as const) {
      if (disabled.includes(v)) continue;
      const p = await crosswordForDate(v, data.date);
      out[v] = p?.id ?? null;
    }
    return { puzzleIds: out };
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
  .inputValidator((data: { id: string }) =>
    z.object({ id: z.string().trim().min(1).max(128) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { deleteCrossword } = await import("./bonus.server");
    return deleteCrossword(data.id);
  });

export const adminSetCrosswordDate = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; date: string | null }) =>
    z.object({ id: z.string().trim().min(1).max(128), date: dateSchema.nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { setCrosswordDate } = await import("./bonus.server");
    return setCrosswordDate(data.id, data.date);
  });

/** Admin: odstrani načrtovano križanko z enega dneva. */
export const adminClearCrosswordDate = createServerFn({ method: "POST" })
  .inputValidator((data: { variant: string; date: string }) =>
    z.object({ variant: variantSchema, date: dateSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { clearCrosswordDate } = await import("./bonus.server");
    return clearCrosswordDate(data.variant, data.date);
  });

/* ============================ KRIŽANKE — PLANER & UREJANJE ============================ */

/** Admin: mesečni pregled dodeljenih križank za eno vrsto. */
export const adminCrosswordMonth = createServerFn({ method: "POST" })
  .inputValidator((data: { variant: string; month: string }) =>
    z.object({ variant: variantSchema, month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { crosswordMonth } = await import("./bonus.server");
    return { days: await crosswordMonth(data.variant, data.month) };
  });

/** Admin: cela križanka za urejanje. */
export const adminGetCrossword = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) =>
    z.object({ id: z.string().trim().min(1).max(128) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { getCrossword: load } = await import("./bonus.server");
    return { puzzle: await load(data.id) };
  });

/** Admin: shrani urejeno križanko. */
export const adminSaveCrossword = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id: string;
      title?: string;
      pattern?: string[];
      solution?: string[];
      entries?: Array<{
        dir: string;
        r: number;
        c: number;
        len: number;
        w: string;
        clue: string;
        num?: number;
      }>;
      publicationDate?: string | null;
    }) =>
      z
        .object({
          id: z.string().trim().min(1).max(128),
          title: z.string().trim().min(1).max(120).optional(),
          pattern: z.array(z.string()).min(1).max(30).optional(),
          solution: z.array(z.string()).min(1).max(30).optional(),
          entries: z
            .array(
              z.object({
                dir: z.enum(["H", "V"]),
                r: z.number().int().min(0).max(40),
                c: z.number().int().min(0).max(40),
                len: z.number().int().min(2).max(40),
                w: z.string().trim().min(2).max(40),
                clue: z.string().trim().min(1).max(300),
                num: z.number().int().min(1).max(200).optional(),
              }),
            )
            .max(200)
            .optional(),
          publicationDate: dateSchema.nullable().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { saveCrossword } = await import("./bonus.server");
    return saveCrossword({
      id: data.id,
      title: data.title,
      pattern: data.pattern,
      solution: data.solution,
      entries: data.entries as never,
      publicationDate: data.publicationDate,
    });
  });
