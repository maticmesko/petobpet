// Server-only logic for optional (bonus) games: visibility scheduling + crossword library.
import type { CrosswordPuzzle, CrosswordEntry, CrosswordVariant } from "./crossword/types";

export const OPTIONAL_GAME_KEYS = ["flux", "mini", "midi", "skandi"] as const;
export type OptionalGameKey = (typeof OPTIONAL_GAME_KEYS)[number];

export interface OptionalSetting {
  game_key: OptionalGameKey;
  is_visible: boolean;
  weekdays: number[];
  dates: string[];
}

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function isoWeekday(date: string): number {
  const d = new Date(`${date}T12:00:00Z`);
  const wd = d.getUTCDay(); // 0 = sunday
  return wd === 0 ? 7 : wd;
}

export function isVisibleOn(s: OptionalSetting, date: string): boolean {
  if (!s.is_visible) return false;
  if (s.dates.length > 0) return s.dates.includes(date);
  if (s.weekdays.length > 0) return s.weekdays.includes(isoWeekday(date));
  return true;
}

export async function loadOptionalSettings(): Promise<OptionalSetting[]> {
  const sb = await adm();
  const { data } = await sb.from("optional_game_settings" as never).select("*");
  const rows = (data ?? []) as unknown as Array<{
    game_key: string;
    is_visible: boolean;
    weekdays: number[] | null;
    dates: string[] | null;
  }>;
  return OPTIONAL_GAME_KEYS.map((key) => {
    const row = rows.find((r) => r.game_key === key);
    return {
      game_key: key,
      is_visible: row ? row.is_visible : true,
      weekdays: (row?.weekdays ?? []).map(Number),
      dates: (row?.dates ?? []).map((d) => String(d).slice(0, 10)),
    };
  });
}

export async function saveOptionalSetting(input: {
  gameKey: OptionalGameKey;
  isVisible: boolean;
  weekdays: number[];
  dates: string[];
}) {
  const sb = await adm();
  const { error } = await sb.from("optional_game_settings" as never).upsert(
    {
      game_key: input.gameKey,
      is_visible: input.isVisible,
      weekdays: input.weekdays,
      dates: input.dates,
    } as never,
    { onConflict: "game_key" },
  );
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/* ===================== CROSSWORDS ===================== */

interface DbCrossword {
  id: string;
  variant: CrosswordVariant;
  slug: string | null;
  title: string;
  rows: number;
  cols: number;
  pattern: string[];
  solution: string[];
  entries: CrosswordEntry[];
  publication_date: string | null;
  created_at: string;
}

function toPuzzle(row: DbCrossword): CrosswordPuzzle {
  return {
    id: row.slug || row.id,
    type: row.variant === "skandi" ? undefined : "numbered",
    title: row.title,
    rows: row.rows,
    cols: row.cols,
    pattern: row.pattern,
    solution: row.solution,
    entries: row.entries,
  };
}

function detectVariant(raw: Record<string, unknown>): CrosswordVariant | null {
  const explicit = String(raw.variant ?? raw.game ?? raw.kind ?? "").toLowerCase();
  if (explicit.includes("mini")) return "mini";
  if (explicit.includes("midi")) return "midi";
  if (explicit.includes("skandi")) return "skandi";
  const id = String(raw.id ?? "").toLowerCase();
  if (id.startsWith("mini")) return "mini";
  if (id.startsWith("midi")) return "midi";
  if (id.startsWith("skandi")) return "skandi";
  const rows = Number(raw.rows ?? 0);
  const cols = Number(raw.cols ?? 0);
  if (rows === 5 && cols === 5) return "mini";
  if (rows === 7 && cols === 7) return "midi";
  if (rows >= 10 || cols >= 10) return "skandi";
  return null;
}

/** Normalize one pasted JSON object into a crossword_puzzles row. */
export function normalizeCrossword(
  raw: unknown,
): { row: Record<string, unknown>; label: string } | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Ni objekt." };
  let r = raw as Record<string, unknown>;
  let date: string | null = null;
  if (typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) date = r.date;
  if (typeof r.publication_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.publication_date))
    date = r.publication_date;
  if (r.content && typeof r.content === "object") {
    r = {
      ...(r.content as Record<string, unknown>),
      variant: r.variant ?? r.game ?? (r.content as Record<string, unknown>).variant,
    };
  }

  const variant = detectVariant(r);
  if (!variant) return { error: "Ne prepoznam vrste križanke (mini/midi/skandi)." };

  const pattern = Array.isArray(r.pattern) ? r.pattern.map(String) : [];
  const solution = Array.isArray(r.solution) ? r.solution.map(String) : [];
  const entriesRaw = Array.isArray(r.entries) ? (r.entries as Array<Record<string, unknown>>) : [];
  if (!pattern.length || !solution.length || !entriesRaw.length)
    return { error: "Manjka pattern, solution ali entries." };

  const rows = Number(r.rows ?? pattern.length);
  const cols = Number(r.cols ?? pattern[0]?.length ?? 0);
  if (pattern.length !== rows || solution.length !== rows)
    return {
      error: `Neskladje: rows=${rows}, pattern=${pattern.length}, solution=${solution.length}.`,
    };

  const entries: CrosswordEntry[] = [];
  for (const e of entriesRaw) {
    const dir = String(e.dir ?? "").toUpperCase() === "V" ? "V" : "H";
    const w = String(e.w ?? e.word ?? "").toUpperCase();
    const clue = String(e.clue ?? e.namig ?? "");
    if (!w || !clue) return { error: "Vnos brez besede ali namiga." };
    const entry: CrosswordEntry = {
      dir,
      r: Number(e.r ?? 0),
      c: Number(e.c ?? 0),
      len: Number(e.len ?? w.length),
      w,
      clue,
    };
    if (e.num !== undefined && e.num !== null) entry.num = Number(e.num);
    entries.push(entry);
  }

  const title =
    String(r.title ?? "").trim() ||
    (variant === "mini"
      ? "Mini križanka"
      : variant === "midi"
        ? "Midi križanka"
        : "Vikend skandinavka");

  return {
    row: {
      variant,
      slug: r.id ? String(r.id) : null,
      title,
      rows,
      cols,
      pattern,
      solution,
      entries,
      publication_date: date,
    },
    label: `${variant} · ${title}${date ? ` · ${date}` : ""}`,
  };
}

/** Dodeli zaporedno arhivsko številko križanki (isti sistem kot obvezne igre). */
export async function assignCrosswordNumber(args: {
  id: string;
  variant: CrosswordVariant;
  date: string | null;
  title: string | null;
}) {
  try {
    const sb = await adm();
    await sb.rpc(
      "assign_puzzle_number" as never,
      {
        p_game_type: args.variant,
        p_puzzle_id: args.id,
        p_publication_date: args.date,
        p_title: args.title ?? null,
        p_theme: args.variant,
        p_status: "scheduled",
      } as never,
    );
  } catch (e) {
    console.warn("[archive] crossword assign failed", e);
  }
}

export async function importCrosswords(rows: Array<Record<string, unknown>>) {
  const sb = await adm();
  let inserted = 0;
  const errors: string[] = [];
  for (const row of rows) {
    const date = (row.publication_date as string | null) ?? null;
    const { data, error } = await sb
      .from("crossword_puzzles" as never)
      .insert({ ...row, publication_date: null } as never)
      .select("id")
      .maybeSingle();
    if (error) errors.push(error.message);
    else {
      inserted++;
      const id = (data as unknown as { id?: string } | null)?.id;
      if (id) {
        if (date) await setCrosswordDate(id, date);
        else
          await assignCrosswordNumber({
            id,
            variant: row.variant as CrosswordVariant,
            date: null,
            title: (row.title as string | null) ?? null,
          });
      }
    }
  }

  return { inserted, errors };
}

/** Mesečni pregled za eno vrsto križanke: dan → dodeljena križanka + arhivska št. */
export async function crosswordMonth(variant: CrosswordVariant, month: string) {
  const sb = await adm();
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${String(last).padStart(2, "0")}`;
  const { data: sched } = await sb
    .from("crossword_schedule" as never)
    .select("puzzle_date, crossword_id")
    .eq("variant", variant)
    .gte("puzzle_date", from)
    .lte("puzzle_date", to);
  const schedRows = (sched ?? []) as unknown as Array<{
    puzzle_date: string;
    crossword_id: string;
  }>;
  const ids = Array.from(new Set(schedRows.map((s) => s.crossword_id)));
  const { data } = await sb
    .from("crossword_puzzles" as never)
    .select("id, title, rows, cols")
    .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const rows = (data ?? []) as unknown as Array<{
    id: string;
    title: string;
    rows: number;
    cols: number;
  }>;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const { data: arch } = await sb
    .from("puzzle_archive_entries" as never)
    .select("puzzle_id, puzzle_number, status")
    .eq("game_type", variant)
    .in("puzzle_id", ids.concat(["-"]));
  const archById = new Map<string, { number: number; status: string }>();
  for (const a of (arch ?? []) as unknown as Array<{
    puzzle_id: string;
    puzzle_number: number;
    status: string;
  }>) {
    archById.set(a.puzzle_id, { number: a.puzzle_number, status: a.status });
  }
  const byDate = new Map<string, string>();
  for (const s of schedRows) byDate.set(s.puzzle_date, s.crossword_id);
  const days: Array<{
    date: string;
    id: string | null;
    title: string | null;
    size: string | null;
    number: number | null;
    status: string | null;
  }> = [];
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const id = byDate.get(date) ?? null;
    const row = id ? byId.get(id) : undefined;
    const a = id ? archById.get(id) : undefined;
    days.push({
      date,
      id: id,
      title: row?.title ?? null,
      size: row ? `${row.rows}×${row.cols}` : null,
      number: a?.number ?? null,
      status: a?.status ?? null,
    });
  }
  return days;
}

/** Cela križanka za urejanje. */
export async function getCrossword(id: string) {
  const sb = await adm();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id,
  );
  const query = sb.from("crossword_puzzles" as never).select("*");
  const { data, error } = await (isUuid ? query.eq("id", id) : query.eq("slug", id))
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data ?? null) as unknown as DbCrossword | null;
}

/** Shrani urejeno križanko (mreža, rešitev, namigi, naslov, datum). */
export async function saveCrossword(input: {
  id: string;
  title?: string;
  pattern?: string[];
  solution?: string[];
  entries?: CrosswordEntry[];
  publicationDate?: string | null;
}) {
  const sb = await adm();
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.pattern !== undefined) {
    patch.pattern = input.pattern;
    patch.rows = input.pattern.length;
    patch.cols = input.pattern[0]?.length ?? 0;
  }
  if (input.solution !== undefined) patch.solution = input.solution;
  if (input.entries !== undefined) patch.entries = input.entries;
  if (input.publicationDate !== undefined) patch.publication_date = input.publicationDate;
  if (Object.keys(patch).length) {
    const { error } = await sb
      .from("crossword_puzzles" as never)
      .update(patch as never)
      .eq("id", input.id);
    if (error) throw new Error(error.message);
  }
  const row = await getCrossword(input.id);
  if (row) {
    await assignCrosswordNumber({
      id: row.id,
      variant: row.variant,
      date: row.publication_date,
      title: row.title,
    });
  }
  return { ok: true as const };
}

export async function listCrosswords(variant?: CrosswordVariant) {
  const sb = await adm();
  let q = sb
    .from("crossword_puzzles" as never)
    .select("id, variant, slug, title, rows, cols, publication_date, created_at, entries")
    .order("publication_date", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true })
    .limit(400);
  if (variant) q = q.eq("variant", variant);
  const { data } = await q;
  const list = (data ?? []) as unknown as Array<
    Omit<DbCrossword, "pattern" | "solution"> & { entries: CrosswordEntry[] }
  >;
  const { data: sched } = await sb
    .from("crossword_schedule" as never)
    .select("puzzle_date, crossword_id")
    .in("crossword_id", list.map((r) => r.id).concat(["00000000-0000-0000-0000-000000000000"]));
  const datesById = new Map<string, string[]>();
  for (const s of (sched ?? []) as unknown as Array<{
    puzzle_date: string;
    crossword_id: string;
  }>) {
    datesById.set(s.crossword_id, [...(datesById.get(s.crossword_id) ?? []), s.puzzle_date]);
  }
  return list.map((r) => ({
    id: r.id,
    variant: r.variant,
    slug: r.slug,
    title: r.title,
    rows: r.rows,
    cols: r.cols,
    entryCount: Array.isArray(r.entries) ? r.entries.length : 0,
    publicationDate: r.publication_date,
    scheduledDates: (datesById.get(r.id) ?? []).sort(),
  }));
}

export async function deleteCrossword(id: string) {
  const sb = await adm();
  const { error } = await sb
    .from("crossword_puzzles" as never)
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/**
 * Načrtuj križanko na dan (ali jo odveži, če je date === null).
 * Ista križanka je lahko načrtovana za več dni (npr. skandinavka za cel vikend) —
 * takrat gre za ISTO uganko in igralcu se rezultat ne resetira.
 */
export async function setCrosswordDate(id: string, date: string | null) {
  const sb = await adm();
  const row = await getCrossword(id);
  if (!row) throw new Error("Križanke ni.");
  if (date && !/^20\d{2}-\d{2}-\d{2}$/.test(date))
    throw new Error("Neveljaven datum — uporabi leto 20xx.");
  if (date) {
    const { error } = await sb
      .from("crossword_schedule" as never)
      .upsert({ puzzle_date: date, variant: row.variant, crossword_id: id } as never, {
        onConflict: "puzzle_date,variant",
      });
    if (error) throw new Error(error.message);
  } else {
    await sb
      .from("crossword_schedule" as never)
      .delete()
      .eq("crossword_id", id);
  }
  // Prvi načrtovani dan ostane "publication_date" (arhiv, številka).
  const { data: firstRow } = await sb
    .from("crossword_schedule" as never)
    .select("puzzle_date")
    .eq("crossword_id", id)
    .order("puzzle_date", { ascending: true })
    .limit(1);
  const first =
    ((firstRow ?? []) as unknown as Array<{ puzzle_date: string }>)[0]?.puzzle_date ?? null;
  await sb
    .from("crossword_puzzles" as never)
    .update({ publication_date: first } as never)
    .eq("id", id);
  await assignCrosswordNumber({ id: row.id, variant: row.variant, date: first, title: row.title });
  return { ok: true as const };
}

/** Odstrani načrtovano križanko z enega dneva (uganka ostane v zalogi). */
export async function clearCrosswordDate(variant: CrosswordVariant, date: string) {
  const sb = await adm();
  const { data: sched } = await sb
    .from("crossword_schedule" as never)
    .select("crossword_id")
    .eq("puzzle_date", date)
    .eq("variant", variant)
    .maybeSingle();
  const id = (sched as unknown as { crossword_id?: string } | null)?.crossword_id ?? null;
  await sb
    .from("crossword_schedule" as never)
    .delete()
    .eq("puzzle_date", date)
    .eq("variant", variant);
  if (id) await setCrosswordDate(id, null);
  return { ok: true as const };
}

/**
 * Uganka za dani dan: samo če je za ta dan izrecno načrtovana.
 * Neobveznih ugank NIKOLI ne nadomeščamo — če ni načrtovana, se ne prikaže.
 */
export async function crosswordForDate(
  variant: CrosswordVariant,
  date: string,
): Promise<CrosswordPuzzle | null> {
  const sb = await adm();
  const cols =
    "id, variant, slug, title, rows, cols, pattern, solution, entries, publication_date, created_at";

  const { data: sched } = await sb
    .from("crossword_schedule" as never)
    .select("crossword_id")
    .eq("puzzle_date", date)
    .eq("variant", variant)
    .maybeSingle();
  const id = (sched as unknown as { crossword_id?: string } | null)?.crossword_id ?? null;
  if (!id) return null;

  const { data } = await sb
    .from("crossword_puzzles" as never)
    .select(cols)
    .eq("id", id)
    .maybeSingle();
  return data ? toPuzzle(data as unknown as DbCrossword) : null;
}
