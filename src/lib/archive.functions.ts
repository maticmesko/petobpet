// Arhiv izdaj: kateri dnevi so na voljo, katere uganke ima dan in kaj je igralec že rešil.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const DAILY = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
const CROSSWORD_VARIANTS = ["mini", "midi", "skandi"] as const;

export type ArchiveGameKind = "daily" | "bonus" | "crossword";

export interface ArchiveDay {
  date: string;
  future: boolean;
  hasEdition: boolean;
  games: Array<{ key: string; kind: ArchiveGameKind }>;
  /** Rešene uganke tega dne (iz shranjenih rezultatov). */
  solved: string[];
  /** Uganke, kjer je igralec razkril rešitev. */
  revealed: string[];
}

function nextDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d) + 24 * 3600 * 1000;
  const dt = new Date(t);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate(),
  ).padStart(2, "0")}`;
}

function isoWeekday(date: string): number {
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  return wd === 0 ? 7 : wd;
}

function switchAllows(
  s: { is_visible: boolean; weekdays: number[]; dates: string[] },
  date: string,
): boolean {
  if (!s.is_visible) return false;
  if (s.dates.length > 0) return s.dates.includes(date);
  if (s.weekdays.length > 0) return s.weekdays.includes(isoWeekday(date));
  return true;
}

/** Javno: pregled arhiva za omejeno obdobje (največ 31 dni). */
export const getArchiveRange = createServerFn({ method: "POST" })
  .inputValidator((data: { playerId?: string; from: string; to: string }) =>
    z
      .object({
        playerId: z.string().uuid().optional(),
        from: dateSchema,
        to: dateSchema,
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { getPuzzleDate } = await import("./time");
    const today = getPuzzleDate();
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { loadGameSwitches, loadDisabledDays } = await import("./availability.server");

    // Varovalka: nikoli več kot 31 dni naenkrat.
    let last = data.from;
    let span = 1;
    while (last < data.to && span < 31) {
      last = nextDate(last);
      span += 1;
    }
    const from = data.from;
    const to = last;

    const [dailyRes, cwRes, playsRes, switches, disabledDays, firstRes] = await Promise.all([
      sb
        .from("daily_puzzles")
        .select("puzzle_date")
        .gte("puzzle_date", from)
        .lte("puzzle_date", to),
      sb
        .from("crossword_schedule" as never)
        .select("puzzle_date, variant")
        .gte("puzzle_date", from)
        .lte("puzzle_date", to),
      data.playerId
        ? sb
            .from("plays")
            .select("puzzle_date, game, solved, gave_up")
            .eq("player_id", data.playerId)
            .gte("puzzle_date", from)
            .lte("puzzle_date", to)
        : Promise.resolve({ data: [] as unknown[] }),
      loadGameSwitches(),
      loadDisabledDays(from, to),
      sb
        .from("daily_puzzles")
        .select("puzzle_date")
        .order("puzzle_date", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

    const editions = new Set(
      ((dailyRes.data ?? []) as Array<{ puzzle_date: string }>).map((r) =>
        String(r.puzzle_date).slice(0, 10),
      ),
    );
    const crosswords = new Map<string, Set<string>>();
    for (const row of (cwRes.data ?? []) as unknown as Array<{
      puzzle_date: string;
      variant: string;
    }>) {
      const key = String(row.puzzle_date).slice(0, 10);
      if (!crosswords.has(key)) crosswords.set(key, new Set());
      crosswords.get(key)!.add(row.variant);
    }
    const solvedByDate = new Map<string, Set<string>>();
    const revealedByDate = new Map<string, Set<string>>();
    for (const p of (playsRes.data ?? []) as unknown as Array<{
      puzzle_date: string;
      game: string;
      solved: boolean;
      gave_up: boolean;
    }>) {
      const key = String(p.puzzle_date).slice(0, 10);
      if (p.solved) {
        if (!solvedByDate.has(key)) solvedByDate.set(key, new Set());
        solvedByDate.get(key)!.add(p.game);
      } else if (p.gave_up) {
        if (!revealedByDate.has(key)) revealedByDate.set(key, new Set());
        revealedByDate.get(key)!.add(p.game);
      }
    }

    const days: ArchiveDay[] = [];
    for (let d = from; d <= to; d = nextDate(d)) {
      const future = d > today;
      const hasEdition = editions.has(d);
      const blocked = new Set<string>();
      for (const s of switches) if (!switchAllows(s, d)) blocked.add(s.game_key);
      for (const x of disabledDays) if (x.puzzle_date === d) blocked.add(x.game_key);

      const games: ArchiveDay["games"] = [];
      if (!future && hasEdition) {
        for (const k of DAILY) if (!blocked.has(k)) games.push({ key: k, kind: "daily" });
        if (!blocked.has("flux")) games.push({ key: "flux", kind: "bonus" });
        for (const v of CROSSWORD_VARIANTS) {
          if (blocked.has(v)) continue;
          if (crosswords.get(d)?.has(v)) games.push({ key: v, kind: "crossword" });
        }
      }

      days.push({
        date: d,
        future,
        hasEdition,
        games,
        solved: [...(solvedByDate.get(d) ?? [])],
        revealed: [...(revealedByDate.get(d) ?? [])],
      });
    }

    const firstDate =
      ((firstRes as { data?: { puzzle_date?: string } | null }).data?.puzzle_date ?? today) &&
      String((firstRes as { data?: { puzzle_date?: string } | null }).data?.puzzle_date ?? today)
        .slice(0, 10);

    return { days, today, firstDate };
  });
