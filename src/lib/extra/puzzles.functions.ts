import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPuzzleDate } from "@/lib/time";
import { addDays, EDITORIAL_KEYS, type EditorialKey } from "./games";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const game = z.enum(EDITORIAL_KEYS);

/** Uganka za dan; prihodnjih ni mogoče prebrati. */
export const getExtraPuzzle = createServerFn({ method: "POST" })
  .inputValidator((d: { game: EditorialKey; date: string }) => z.object({ game, date }).parse(d))
  .handler(async ({ data }) => {
    if (data.date > getPuzzleDate()) throw new Error("Uganka še ni na voljo.");
    const { assertAccess } = await import("@/lib/billing/access.server");
    await assertAccess({ kind: "game", key: data.game, date: data.date });
    const { puzzleFor } = await import("./puzzles.server");
    const p = await puzzleFor(data.game, data.date);
    return p ? { title: p.title, content: p.content as Record<string, never> } : null;
  });

/** Kateri dnevi imajo uganko (za naslovnico, arhiv in zbirke). Vsebine ne razkrije. */
export const getExtraDays = createServerFn({ method: "POST" })
  .inputValidator((d: { from: string; to: string }) => z.object({ from: date, to: date }).parse(d))
  .handler(async ({ data }) => {
    const today = getPuzzleDate();
    const to = data.to > today ? today : data.to;
    if (data.from > to) return [];
    const from = data.from < addDays(to, -400) ? addDays(to, -400) : data.from;
    const { publishedBetween } = await import("./puzzles.server");
    return publishedBetween(from, to);
  });

async function admin() {
  const { requireAdmin } = await import("@/lib/admin-auth.server");
  await requireAdmin();
  return import("./puzzles.server");
}
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export const adminListExtraPuzzles = createServerFn({ method: "GET" }).handler(async () => {
  const S = await admin();
  return (await S.listAll()).map((r) => ({
    ...r,
    content: JSON.stringify(r.content),
    problem: S.checkContent(r.game, r.content),
  }));
});
export type AdminExtraPuzzle = Awaited<ReturnType<typeof adminListExtraPuzzles>>[number];

export const adminApproveExtraPuzzle = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => ({
    date: await (await admin()).approve(data.id, addDays(getPuzzleDate(), 1)),
  }));

/** Vrne uganko med osnutke ali jo zavrne. Že objavljene ni mogoče umakniti. */
export const adminSetExtraStatus = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; status: "osnutek" | "zavrnjeno" }) =>
    z.object({ id: z.string().uuid(), status: z.enum(["osnutek", "zavrnjeno"]) }).parse(d),
  )
  .handler(async ({ data }) => {
    await admin();
    const sb = await db();
    const { data: row, error } = await sb
      .from("extra_puzzles")
      .select("publication_date")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    if (row.publication_date && String(row.publication_date).slice(0, 10) <= getPuzzleDate())
      throw new Error("Uganka je že objavljena in ostane v arhivu.");
    const { error: e } = await sb
      .from("extra_puzzles")
      .update({ status: data.status, publication_date: null, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (e) throw new Error(e.message);
    return { ok: true };
  });

export const adminSaveExtraPuzzle = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; title: string; content: string; date: string | null }) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(120),
        content: z.string().max(60_000),
        date: date.nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const S = await admin();
    const sb = await db();
    const { data: row, error } = await sb
      .from("extra_puzzles")
      .select("game, status, publication_date")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    let content: unknown;
    try {
      content = JSON.parse(data.content);
    } catch {
      throw new Error("Vsebina ni veljaven JSON.");
    }
    const bad = S.checkContent(row.game as EditorialKey, content);
    if (bad) throw new Error(bad);
    const today = getPuzzleDate(),
      old = row.publication_date ? String(row.publication_date).slice(0, 10) : null;
    const moved = row.status === "potrjeno" && data.date !== old;
    if (moved && ((old && old <= today) || !data.date || data.date <= today))
      throw new Error("Datum lahko premakneš samo med prihodnjimi dnevi.");
    const { error: e } = await sb
      .from("extra_puzzles")
      .update({
        title: data.title,
        content: content as never,
        ...(moved ? { publication_date: data.date } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (e) throw new Error(e.code === "23505" ? "Ta dan ali naslov je že zaseden." : e.message);
    return { ok: true };
  });

/** Uvoz osnutkov iz JSON: [{ game, title, content, note? }]. Obstoječe naslove preskoči. */
export const adminImportExtraPuzzles = createServerFn({ method: "POST" })
  .inputValidator((d: { json: string }) =>
    z.object({ json: z.string().min(2).max(1_500_000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const S = await admin();
    let raw: unknown;
    try {
      raw = JSON.parse(data.json);
    } catch {
      throw new Error("Datoteka ni veljaven JSON.");
    }
    const items = z
      .array(
        z.object({
          game,
          title: z.string().trim().min(1).max(120),
          content: z.unknown(),
          note: z.string().max(500).optional(),
        }),
      )
      .min(1)
      .max(500)
      .parse(raw);
    const problems: string[] = [];
    const good = items.filter((i) => {
      const bad = S.checkContent(i.game, i.content);
      if (bad) problems.push(`${i.title}: ${bad}`);
      return !bad;
    });
    let added = 0;
    if (good.length) {
      const sb = await db();
      const { data: rows, error } = await sb
        .from("extra_puzzles")
        .upsert(
          good.map((i) => ({
            game: i.game,
            title: i.title,
            content: i.content as never,
            note: i.note ?? null,
          })),
          { onConflict: "game,title", ignoreDuplicates: true },
        )
        .select("id");
      if (error) throw new Error(error.message);
      added = rows?.length ?? 0;
    }
    return { added, skipped: good.length - added, problems };
  });
