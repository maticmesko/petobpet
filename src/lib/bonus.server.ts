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
export function normalizeCrossword(raw: unknown): { row: Record<string, unknown>; label: string } | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Ni objekt." };
  let r = raw as Record<string, unknown>;
  let date: string | null = null;
  if (typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) date = r.date;
  if (typeof r.publication_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.publication_date))
    date = r.publication_date;
  if (r.content && typeof r.content === "object") {
    r = { ...(r.content as Record<string, unknown>), variant: r.variant ?? r.game ?? (r.content as Record<string, unknown>).variant };
  }

  const variant = detectVariant(r);
  if (!variant) return { error: "Ne prepoznam vrste križanke (mini/midi/skandi)." };

  const pattern = Array.isArray(r.pattern) ? r.pattern.map(String) : [];
  const solution = Array.isArray(r.solution) ? r.solution.map(String) : [];
  const entriesRaw = Array.isArray(r.entries) ? (r.entries as Array<Record<string, unknown>>) : [];
  if (!pattern.length || !solution.length || !entriesRaw.length)
    return { error: "Manjka pattern, solution ali entries." };

  const rows = Number(r.rows ?? pattern.length);
  const cols = Number(r.cols ?? (pattern[0]?.length ?? 0));
  if (pattern.length !== rows || solution.length !== rows)
    return { error: `Neskladje: rows=${rows}, pattern=${pattern.length}, solution=${solution.length}.` };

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

  const title = String(r.title ?? "").trim() ||
    (variant === "mini" ? "Mini križanka" : variant === "midi" ? "Midi križanka" : "Vikend skandinavka");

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

export async function importCrosswords(rows: Array<Record<string, unknown>>) {
  const sb = await adm();
  let inserted = 0;
  const errors: string[] = [];
  for (const row of rows) {
    if (row.publication_date) {
      await sb
        .from("crossword_puzzles" as never)
        .delete()
        .eq("variant", row.variant as string)
        .eq("publication_date", row.publication_date as string);
    }
    const { error } = await sb.from("crossword_puzzles" as never).insert(row as never);
    if (error) errors.push(error.message);
    else inserted++;
  }
  return { inserted, errors };
}

export async function listCrosswords(variant?: CrosswordVariant) {
  const sb = await adm();
  let q = sb
    .from("crossword_puzzles" as never)
    .select("id, variant, slug, title, rows, cols, publication_date, created_at, entries")
    .order("publication_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(400);
  if (variant) q = q.eq("variant", variant);
  const { data } = await q;
  const list = (data ?? []) as unknown as Array<
    Omit<DbCrossword, "pattern" | "solution"> & { entries: CrosswordEntry[] }
  >;
  return list.map((r) => ({
    id: r.id,
    variant: r.variant,
    slug: r.slug,
    title: r.title,
    rows: r.rows,
    cols: r.cols,
    entryCount: Array.isArray(r.entries) ? r.entries.length : 0,
    publicationDate: r.publication_date,
  }));
}

export async function deleteCrossword(id: string) {
  const sb = await adm();
  const { error } = await sb.from("crossword_puzzles" as never).delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

export async function setCrosswordDate(id: string, date: string | null) {
  const sb = await adm();
  if (date) {
    const { data: row } = await sb
      .from("crossword_puzzles" as never)
      .select("variant")
      .eq("id", id)
      .maybeSingle();
    const variant = (row as unknown as { variant?: string } | null)?.variant;
    if (variant) {
      await sb
        .from("crossword_puzzles" as never)
        .delete()
        .eq("variant", variant)
        .eq("publication_date", date)
        .neq("id", id);
    }
  }
  const { error } = await sb
    .from("crossword_puzzles" as never)
    .update({ publication_date: date } as never)
    .eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Puzzle for a given variant/date: exact date → latest published before → any undated. */
export async function crosswordForDate(
  variant: CrosswordVariant,
  date: string,
): Promise<CrosswordPuzzle | null> {
  const sb = await adm();
  const cols = "id, variant, slug, title, rows, cols, pattern, solution, entries, publication_date, created_at";

  const exact = await sb
    .from("crossword_puzzles" as never)
    .select(cols)
    .eq("variant", variant)
    .eq("publication_date", date)
    .maybeSingle();
  if (exact.data) return toPuzzle(exact.data as unknown as DbCrossword);

  const before = await sb
    .from("crossword_puzzles" as never)
    .select(cols)
    .eq("variant", variant)
    .not("publication_date", "is", null)
    .lte("publication_date", date)
    .order("publication_date", { ascending: false })
    .limit(1);
  const beforeRow = (before.data ?? [])[0];
  if (beforeRow) return toPuzzle(beforeRow as unknown as DbCrossword);

  const undated = await sb
    .from("crossword_puzzles" as never)
    .select(cols)
    .eq("variant", variant)
    .is("publication_date", null)
    .order("created_at", { ascending: true })
    .limit(50);
  const pool = (undated.data ?? []) as unknown as DbCrossword[];
  if (pool.length) {
    const seed = Number(date.replaceAll("-", ""));
    return toPuzzle(pool[seed % pool.length]);
  }
  return null;
}
