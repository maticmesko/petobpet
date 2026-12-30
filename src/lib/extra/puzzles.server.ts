// Uredniške uganke dodatnih iger (tabela extra_puzzles). Samo na strežniku.
import { isCvetoberPuzzle } from "./cvetober";
import { nextFreeDate, type EditorialKey } from "./games";
import { isLestvicaPuzzle } from "./lestvica";
import { isNitPuzzle } from "./nit";
import { isStopnicePuzzle } from "./stopnice";

export type PuzzleStatus = "osnutek" | "potrjeno" | "zavrnjeno";
export interface ExtraPuzzleRow {
  id: string;
  game: EditorialKey;
  title: string;
  content: unknown;
  status: PuzzleStatus;
  publication_date: string | null;
  note: string | null;
}
const CHECK: Record<EditorialKey, (c: unknown) => string | null> = {
  nit: isNitPuzzle,
  stopnice: isStopnicePuzzle,
  lestvica: isLestvicaPuzzle,
  cvetober: isCvetoberPuzzle,
};
/** Vrne opis napake ali null, če je vsebina igralna. */
export function checkContent(game: EditorialKey, content: unknown): string | null {
  try {
    return CHECK[game](content);
  } catch {
    return "Vsebina ni v pravi obliki.";
  }
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
export async function puzzleFor(
  game: EditorialKey,
  date: string,
): Promise<{ title: string; content: unknown } | null> {
  const sb = await db();
  const { data, error } = await sb
    .from("extra_puzzles")
    .select("title, content")
    .eq("game", game)
    .eq("publication_date", date)
    .eq("status", "potrjeno")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
/** Ime za arhiv, ki ne razkrije rešitve (naslov v adminu jo lahko). */
export function publicTitle(game: EditorialKey, content: unknown): string {
  const c = content as {
    words?: string[];
    chain?: string[];
    headline?: string;
    center?: string;
    letters?: string[];
  };
  if (game === "nit") return `»${c.words?.[0] ?? ""}« in še štiri besede`;
  if (game === "stopnice") return `${c.chain?.[0] ?? ""} → ${c.chain?.at(-1) ?? ""}`;
  if (game === "lestvica") return c.headline ?? "";
  return [c.center, ...(c.letters ?? [])].join(" ").toLocaleUpperCase("sl");
}
export async function publishedBetween(
  from: string,
  to: string,
): Promise<{ game: EditorialKey; date: string; title: string }[]> {
  const sb = await db();
  const { data, error } = await sb
    .from("extra_puzzles")
    .select("game, publication_date, content")
    .eq("status", "potrjeno")
    .gte("publication_date", from)
    .lte("publication_date", to);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    game: r.game as EditorialKey,
    date: String(r.publication_date).slice(0, 10),
    title: publicTitle(r.game as EditorialKey, r.content),
  }));
}
export async function listAll(): Promise<ExtraPuzzleRow[]> {
  const sb = await db();
  const { data, error } = await sb
    .from("extra_puzzles")
    .select("id, game, title, content, status, publication_date, note")
    .order("created_at", { ascending: true })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []) as ExtraPuzzleRow[];
}
/** Potrdi uganko in ji dodeli prvi prosti dan objave. */
export async function approve(id: string, tomorrow: string): Promise<string> {
  const sb = await db();
  const { data: row, error } = await sb
    .from("extra_puzzles")
    .select("id, game, content, publication_date")
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  const game = row.game as EditorialKey;
  const bad = checkContent(game, row.content);
  if (bad) throw new Error(bad);
  if (row.publication_date) return String(row.publication_date).slice(0, 10);
  // Dva hkratna klika lahko izbereta isti dan; unikatni indeks drugega zavrne, zato poskusimo znova.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: used, error: e1 } = await sb
      .from("extra_puzzles")
      .select("publication_date")
      .eq("game", game)
      .not("publication_date", "is", null);
    if (e1) throw new Error(e1.message);
    const date = nextFreeDate(
      game,
      new Set((used ?? []).map((r) => String(r.publication_date).slice(0, 10))),
      tomorrow,
    );
    const { error: e2 } = await sb
      .from("extra_puzzles")
      .update({ status: "potrjeno", publication_date: date, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (!e2) return date;
    if (e2.code !== "23505") throw new Error(e2.message);
  }
  throw new Error("Prostega dneva ni bilo mogoče dodeliti. Poskusi znova.");
}
