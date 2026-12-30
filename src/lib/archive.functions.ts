// Arhiv izdaj: kateri dnevi so na voljo, katere uganke ima dan in kaj je igralec že rešil.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { revealsSong } from "./song-spoiler";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const DAILY = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
const CROSSWORD_VARIANTS = ["mini", "midi", "skandi"] as const;

export type ArchiveGameKind = "daily" | "bonus" | "crossword";

export interface ArchiveDay {
  date: string;
  future: boolean;
  hasEdition: boolean;
  games: Array<{ key: string; kind: ArchiveGameKind; title?: string }>;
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
    const { isArchiveEnabled } = await import("./site-settings.server");
    if (!(await isArchiveEnabled())) {
      return {
        days: [] as ArchiveDay[],
        today,
        firstDate: null as string | null,
        disabled: true as const,
      };
    }
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { loadGameSwitches, loadDisabledDays } = await import("./availability.server");

    // Varovalka: nikoli več kot 92 dni naenkrat.
    let last = data.from;
    let span = 1;
    while (last < data.to && span < 92) {
      last = nextDate(last);
      span += 1;
    }
    const from = data.from;
    const to = last;

    const [dailyRes, cwRes, playsRes, switches, disabledDays, firstRes] = await Promise.all([
      sb
        .from("daily_puzzles")
        .select(
          "puzzle_date, povezave_event_id, casovnica_event_id, vijuga_event_id, planinka_event_id",
        )
        .gte("puzzle_date", from)
        .lte("puzzle_date", to),
      sb
        .from("crossword_schedule" as never)
        .select("puzzle_date, variant, crossword_id")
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

    const dailyRows = (dailyRes.data ?? []) as unknown as Array<{
      puzzle_date: string;
      povezave_event_id: string | null;
      casovnica_event_id: string | null;
      vijuga_event_id: string | null;
      planinka_event_id: string | null;
    }>;
    const editions = new Set(dailyRows.map((r) => String(r.puzzle_date).slice(0, 10)));
    const crosswords = new Map<string, Map<string, string>>();
    for (const row of (cwRes.data ?? []) as unknown as Array<{
      puzzle_date: string;
      variant: string;
      crossword_id: string | null;
    }>) {
      const key = String(row.puzzle_date).slice(0, 10);
      if (!crosswords.has(key)) crosswords.set(key, new Map());
      crosswords.get(key)!.set(row.variant, row.crossword_id ?? "");
    }

    // Naslovi ugank (tema/ime) za lepše kartice v pasu »Poskusi tudi te«.
    const ids = (key: keyof (typeof dailyRows)[number]) =>
      Array.from(new Set(dailyRows.map((r) => r[key]).filter((v): v is string => !!v)));
    const cwIds = Array.from(
      new Set([...crosswords.values()].flatMap((m) => [...m.values()]).filter((v) => v.length > 0)),
    );
    const fetchTitles = async (
      table: string,
      column: "name" | "title" | "theme",
      list: string[],
    ) => {
      if (list.length === 0) return new Map<string, string>();
      const { data: rows } = await sb
        .from(table as never)
        .select(`id, ${column}`)
        .in("id", list);
      const map = new Map<string, string>();
      for (const r of (rows ?? []) as unknown as Array<Record<string, string | null>>) {
        const value = (r[column] ?? "").trim();
        if (r.id && value) map.set(r.id, value);
      }
      return map;
    };
    const [povTitles, casTitles, vijTitles, planTitles, cwTitles] = await Promise.all([
      fetchTitles("povezave_events", "name", ids("povezave_event_id")),
      fetchTitles("casovnica_events", "theme", ids("casovnica_event_id")),
      fetchTitles("vijuga_events", "theme", ids("vijuga_event_id")),
      fetchTitles("planinka_events", "name", ids("planinka_event_id")),
      fetchTitles("crossword_puzzles", "title", cwIds),
    ]);
    const titlesByDate = new Map<string, Record<string, string>>();
    for (const r of dailyRows) {
      const key = String(r.puzzle_date).slice(0, 10);
      const entry: Record<string, string> = {};
      const put = (game: string, id: string | null, map: Map<string, string>) => {
        const t = id ? map.get(id) : undefined;
        if (t) entry[game] = t;
      };
      put("povezave", r.povezave_event_id, povTitles);
      put("casovnica", r.casovnica_event_id, casTitles);
      put("vijuga", r.vijuga_event_id, vijTitles);
      put("planinka", r.planinka_event_id, planTitles);
      titlesByDate.set(key, entry);
    }
    // Odmev in Preklop nimata svojega naslova — sestavimo smiselnega iz vsebine dneva.
    const [songRes, fluxRes] = await Promise.all([
      sb
        .from("daily_song" as never)
        .select("puzzle_date, category, title")
        .gte("puzzle_date", from)
        .lte("puzzle_date", to),
      sb
        .from("daily_puzzles")
        .select("puzzle_date, flux_board_id")
        .gte("puzzle_date", from)
        .lte("puzzle_date", to),
    ]);
    /** Dnevi, ki res imajo pesem dneva — brez nje Odmeva ni mogoče igrati. */
    const odmevDays = new Set<string>();
    /** Naslov pesmi je rešitev — nikoli ga ne uporabimo kot naslov uganke. */
    const songTitles = new Map<string, string>();
    for (const row of (songRes.data ?? []) as unknown as Array<{
      puzzle_date: string;
      category: string | null;
      title: string | null;
    }>) {
      const key = String(row.puzzle_date).slice(0, 10);
      odmevDays.add(key);
      const st = (row.title ?? "").trim();
      if (st) songTitles.set(key, st);
      const cat = (row.category ?? "").trim();
      if (!cat || revealsSong(cat, st)) continue;
      const entry = titlesByDate.get(key) ?? {};
      entry["odmev"] = cat;
      titlesByDate.set(key, entry);
    }

    const fluxIds = Array.from(
      new Set(
        ((fluxRes.data ?? []) as unknown as Array<{ flux_board_id: string | null }>)
          .map((r) => r.flux_board_id)
          .filter((v): v is string => !!v),
      ),
    );
    if (fluxIds.length > 0) {
      const { data: boards } = await sb
        .from("flux_boards" as never)
        .select("id, size")
        .in("id", fluxIds);
      const sizeById = new Map<string, number>();
      for (const b of (boards ?? []) as unknown as Array<{ id: string; size: number | null }>) {
        if (b.id && b.size) sizeById.set(b.id, b.size);
      }
      for (const row of (fluxRes.data ?? []) as unknown as Array<{
        puzzle_date: string;
        flux_board_id: string | null;
      }>) {
        const size = row.flux_board_id ? sizeById.get(row.flux_board_id) : undefined;
        if (!size) continue;
        const key = String(row.puzzle_date).slice(0, 10);
        const entry = titlesByDate.get(key) ?? {};
        entry["flux"] = `Mreža ${size}×${size}`;
        titlesByDate.set(key, entry);
      }
    }

    for (const [date, variants] of crosswords) {
      const entry = titlesByDate.get(date) ?? {};
      for (const [variant, id] of variants) {
        const t = id ? cwTitles.get(id) : undefined;
        if (t) entry[variant] = t;
      }
      titlesByDate.set(date, entry);
    }

    // Uredniška imena iz arhiva imajo prednost (admin jih lahko doda za nazaj).
    const { data: archRows } = await sb
      .from("puzzle_archive_entries" as never)
      .select("game_type, publication_date, title")
      .gte("publication_date", from)
      .lte("publication_date", to);
    for (const r of (archRows ?? []) as unknown as Array<{
      game_type: string;
      publication_date: string | null;
      title: string | null;
    }>) {
      const t = (r.title ?? "").trim();
      if (!t || !r.publication_date) continue;
      const key = String(r.publication_date).slice(0, 10);
      // Varovalka: pri Odmevu naslov pesmi ne sme razkriti rešitve.
      if (r.game_type === "odmev" && revealsSong(t, songTitles.get(key) ?? "")) continue;
      const entry = titlesByDate.get(key) ?? {};
      entry[r.game_type] = t;
      titlesByDate.set(key, entry);
    }

    // Dodatne igre z uredniško vsebino. Napaka tu ne sme zapreti arhiva.
    const extrasByDate = new Map<string, { game: string; title: string }[]>();
    try {
      const { publishedBetween } = await import("./extra/puzzles.server");
      for (const e of await publishedBetween(from, to < today ? to : today))
        extrasByDate.set(e.date, [...(extrasByDate.get(e.date) ?? []), e]);
    } catch (e) {
      console.error("[arhiv] dodatne igre:", e instanceof Error ? e.message : e);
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
      const titles = titlesByDate.get(d) ?? {};
      const withTitle = (key: string, kind: ArchiveGameKind) =>
        titles[key] ? { key, kind, title: titles[key] } : { key, kind };
      if (!future) {
        const dailyRow = dailyRows.find((row) => String(row.puzzle_date).slice(0, 10) === d);
        const publishedDaily = new Set<string>();
        if (dailyRow?.povezave_event_id) publishedDaily.add("povezave");
        if (dailyRow?.casovnica_event_id) publishedDaily.add("casovnica");
        if (dailyRow?.vijuga_event_id) publishedDaily.add("vijuga");
        if (dailyRow?.planinka_event_id) publishedDaily.add("planinka");
        if (odmevDays.has(d)) publishedDaily.add("odmev");
        for (const k of DAILY) {
          if (!blocked.has(k) && publishedDaily.has(k)) games.push(withTitle(k, "daily"));
        }

        const fluxRow = (
          (fluxRes.data ?? []) as unknown as Array<{
            puzzle_date: string;
            flux_board_id: string | null;
          }>
        ).find((row) => String(row.puzzle_date).slice(0, 10) === d);
        if (!blocked.has("flux") && fluxRow?.flux_board_id) games.push(withTitle("flux", "bonus"));
        for (const e of extrasByDate.get(d) ?? [])
          games.push({ key: e.game, kind: "bonus", title: e.title });
        for (const v of CROSSWORD_VARIANTS) {
          if (blocked.has(v)) continue;
          if (crosswords.get(d)?.has(v)) games.push(withTitle(v, "crossword"));
        }
      }

      days.push({
        date: d,
        future,
        hasEdition: hasEdition || games.length > 0,
        games,
        solved: [...(solvedByDate.get(d) ?? [])],
        revealed: [...(revealedByDate.get(d) ?? [])],
      });
    }

    const firstDate =
      ((firstRes as { data?: { puzzle_date?: string } | null }).data?.puzzle_date ?? today) &&
      String(
        (firstRes as { data?: { puzzle_date?: string } | null }).data?.puzzle_date ?? today,
      ).slice(0, 10);

    return { days, today, firstDate, disabled: false as const };
  });
