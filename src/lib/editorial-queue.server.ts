// Uredniška čakalnica — strežniška logika. Kliče se samo iz admin funkcij (requireAdmin)
// ali iz preizkusov s service-role odjemalcem. Nikoli ne zamenja, premakne ali izbriše obstoječega razporeda.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  DATE_RE,
  MAX_CLIP_START_MS,
  SCHEDULE_GAMES,
  addDays,
  composeQuoteText,
  hintProblem,
  ljubljanaToday,
  mergeReview,
  payloadSchema,
  stable,
  taskKey,
  type DaySchedule,
  type ImportItem,
  type QueueDay,
  type QueuePayload,
  type ReviewEntry,
  type ReviewState,
  type ReviewStatus,
  type ScheduleGame,
} from "./editorial-queue";

type Sb = SupabaseClient<Database>;
export type Result<T = object> = ({ ok: true } & T) | { ok: false; code: string; message: string };

const fail = (code: string, message: string): { ok: false; code: string; message: string } => ({
  ok: false,
  code,
  message,
});
const EMPTY_PAYLOAD: QueuePayload = payloadSchema.parse({});

const EVENT_SRC: Record<
  ScheduleGame,
  {
    table: "povezave_events" | "casovnica_events" | "vijuga_events" | "planinka_events";
    col: string;
    fk: "povezave_event_id" | "casovnica_event_id" | "vijuga_event_id" | "planinka_event_id";
  }
> = {
  povezave: { table: "povezave_events", col: "name", fk: "povezave_event_id" },
  casovnica: { table: "casovnica_events", col: "theme", fk: "casovnica_event_id" },
  vijuga: { table: "vijuga_events", col: "theme", fk: "vijuga_event_id" },
  planinka: { table: "planinka_events", col: "peak", fk: "planinka_event_id" },
};

function asReview(v: unknown): ReviewState {
  const o = (v && typeof v === "object" ? v : {}) as ReviewState;
  return { games: { ...(o.games ?? {}) }, tasks: { ...(o.tasks ?? {}) } };
}

/** Dejanski razpored za dneve [from, from+days). */
export async function loadSchedule(
  sb: Sb,
  from: string,
  days: number,
): Promise<Map<string, DaySchedule>> {
  const to = addDays(from, days);
  const [daily, songs, arch] = await Promise.all([
    sb
      .from("daily_puzzles")
      .select(
        "puzzle_date, quote_id, povezave_event_id, casovnica_event_id, vijuga_event_id, planinka_event_id",
      )
      .gte("puzzle_date", from)
      .lt("puzzle_date", to),
    sb.from("daily_song").select("*").gte("puzzle_date", from).lt("puzzle_date", to),
    sb
      .from("puzzle_archive_entries")
      .select("puzzle_id, puzzle_number, publication_date")
      .eq("game_type", "odmev")
      .gte("publication_date", from)
      .lt("publication_date", to),
  ]);
  for (const r of [daily, songs, arch]) if (r.error) throw new Error(r.error.message);
  const rows = daily.data ?? [];

  const names = new Map<string, string>();
  await Promise.all(
    SCHEDULE_GAMES.map(async (g) => {
      const src = EVENT_SRC[g];
      const ids = rows.map((r) => r[src.fk]).filter((x): x is string => !!x);
      if (!ids.length) return;
      const { data } = await sb.from(src.table).select("*").in("id", ids);
      for (const e of (data ?? []) as Array<Record<string, unknown>>) {
        names.set(`${g}:${String(e["id"])}`, String(e[src.col] ?? e["name"] ?? "brez naslova"));
      }
    }),
  );
  const quoteIds = rows.map((r) => r.quote_id).filter((x): x is string => !!x);
  const quotes = new Map<string, string>();
  if (quoteIds.length) {
    const { data } = await sb.from("praise_lines").select("id, text").in("id", quoteIds);
    for (const q of data ?? []) quotes.set(q.id, q.text);
  }

  const out = new Map<string, DaySchedule>();
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    const d = rows.find((r) => r.puzzle_date === date);
    const s = (songs.data ?? []).find((r) => r.puzzle_date === date);
    const a = (arch.data ?? []).find((r) => r.publication_date === date);
    const games = {} as DaySchedule["games"];
    for (const g of SCHEDULE_GAMES) {
      const id = d?.[EVENT_SRC[g].fk] ?? null;
      // Dodelitev šteje samo, če uganka res obstaja.
      games[g] = id && names.has(`${g}:${id}`) ? { id, name: names.get(`${g}:${id}`)! } : null;
    }
    out.set(date, {
      song: s
        ? {
            title: s.title,
            artist: s.artist,
            category: s.category,
            previewUrl: s.preview_url,
            artworkUrl: s.artwork_url,
            itunesId: s.itunes_track_id,
            clipStartMs: s.clip_start_ms,
            archiveNumber: a?.puzzle_number ?? null,
          }
        : null,
      quote:
        d?.quote_id && quotes.has(d.quote_id)
          ? { id: d.quote_id, text: quotes.get(d.quote_id)! }
          : null,
      games,
    });
  }
  return out;
}

export async function loadWeek(sb: Sb, from: string): Promise<QueueDay[]> {
  const to = addDays(from, 7);
  const [queue, schedule] = await Promise.all([
    sb.from("top5_editorial_queue").select("*").gte("puzzle_date", from).lt("puzzle_date", to),
    loadSchedule(sb, from, 7),
  ]);
  if (queue.error) throw new Error(queue.error.message);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(from, i);
    const row = (queue.data ?? []).find((r) => r.puzzle_date === date);
    const parsed = payloadSchema.safeParse(row?.payload ?? {});
    return {
      date,
      inQueue: !!row,
      payload: parsed.success ? parsed.data : EMPTY_PAYLOAD,
      payloadIssues: parsed.success
        ? []
        : parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`),
      review: asReview(row?.review_state),
      schedule: schedule.get(date)!,
      updatedAt: row?.updated_at ?? null,
    };
  });
}

export type ImportRow = {
  date: string;
  action: "new" | "changed" | "unchanged" | "skipped";
  note?: string;
  decisionsKept: number;
};

/** Idempotenten uvoz: piše samo payload, uredniških odločitev (review_state) se nikoli ne dotakne. */
export async function importPayloads(
  sb: Sb,
  items: ImportItem[],
  dryRun: boolean,
  today = ljubljanaToday(),
): Promise<ImportRow[]> {
  if (!items.length) return [];
  const { data: existing, error } = await sb
    .from("top5_editorial_queue")
    .select("puzzle_date, payload, review_state")
    .in(
      "puzzle_date",
      items.map((i) => i.date),
    );
  if (error) throw new Error(error.message);
  const out: ImportRow[] = [];
  for (const it of items) {
    if (it.date <= today) {
      out.push({
        date: it.date,
        action: "skipped",
        note: "dan je že objavljen ali današnji",
        decisionsKept: 0,
      });
      continue;
    }
    const row = (existing ?? []).find((r) => r.puzzle_date === it.date);
    const rv = asReview(row?.review_state);
    const kept = Object.keys(rv.games ?? {}).length + Object.keys(rv.tasks ?? {}).length;
    const same = row
      ? stable(payloadSchema.safeParse(row.payload).data ?? row.payload) === stable(it.payload)
      : false;
    const action: ImportRow["action"] = !row ? "new" : same ? "unchanged" : "changed";
    if (!dryRun && action !== "unchanged") {
      const payload = it.payload as unknown as NonNullable<Json>;
      const res = row
        ? await sb.from("top5_editorial_queue").update({ payload }).eq("puzzle_date", it.date)
        : await sb.from("top5_editorial_queue").insert({ puzzle_date: it.date, payload });
      if (res.error) throw new Error(`${it.date}: ${res.error.message}`);
    }
    out.push({ date: it.date, action, decisionsKept: kept });
  }
  return out;
}

async function writeReview(
  sb: Sb,
  date: string,
  scope: "games" | "tasks",
  key: string,
  entry: ReviewEntry | null,
) {
  const { data: row, error } = await sb
    .from("top5_editorial_queue")
    .select("review_state")
    .eq("puzzle_date", date)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const next = mergeReview(
    asReview(row?.review_state),
    scope,
    key,
    entry,
  ) as unknown as NonNullable<Json>;
  const res = row
    ? await sb.from("top5_editorial_queue").update({ review_state: next }).eq("puzzle_date", date)
    : await sb.from("top5_editorial_queue").insert({ puzzle_date: date, review_state: next });
  if (res.error) throw new Error(res.error.message);
}

/** Ročna oznaka urednika. "Preverjeno" je dovoljeno samo, če dodelitev v razporedu res obstaja. */
export async function setReview(
  sb: Sb,
  input: {
    date: string;
    scope: "games" | "tasks";
    key: string;
    status: ReviewStatus | null;
    note?: string | undefined;
  },
): Promise<Result> {
  if (!DATE_RE.test(input.date)) return fail("invalid_input", "Neveljaven datum.");
  const entry: ReviewEntry | null = input.status
    ? {
        status: input.status,
        at: new Date().toISOString(),
        ...(input.note ? { note: input.note.slice(0, 500) } : {}),
      }
    : null;
  if (input.scope === "tasks") {
    if (input.status && input.status !== "reviewed")
      return fail("invalid_input", "Opravilo lahko označiš samo kot pregledano.");
    const { data: row } = await sb
      .from("top5_editorial_queue")
      .select("payload")
      .eq("puzzle_date", input.date)
      .maybeSingle();
    const p = payloadSchema.safeParse(row?.payload ?? {});
    if (!p.success || !p.data.manual_tasks.some((t) => taskKey(t) === input.key))
      return fail("not_found", "Tega opravila ni v čakalnici.");
  } else {
    const schedule = (await loadSchedule(sb, input.date, 1)).get(input.date)!;
    const exists =
      input.key === "odmev"
        ? !!schedule.song
        : input.key === "quote"
          ? !!schedule.quote
          : (SCHEDULE_GAMES as readonly string[]).includes(input.key)
            ? !!schedule.games[input.key as ScheduleGame]
            : null;
    if (exists === null) return fail("invalid_input", "Neznana igra.");
    const allowed: ReviewStatus[] =
      input.key === "odmev"
        ? ["kept", "verified"]
        : input.key === "quote"
          ? ["verified", "skipped"]
          : ["verified"];
    if (input.status && !allowed.includes(input.status))
      return fail("invalid_input", "Ta oznaka tukaj ni dovoljena.");
    if (input.status && input.status !== "skipped" && !exists) {
      return fail(
        "not_assigned",
        "Za ta dan še ni dejanske dodelitve, zato je ne morem označiti kot preverjene.",
      );
    }
  }
  await writeReview(sb, input.date, input.scope, input.key, entry);
  return { ok: true };
}

/* ------------------------------ Odmev ------------------------------ */

export type ITunesLookup = {
  trackId: number;
  trackName: string;
  artistName: string;
  previewUrl?: string;
  artworkUrl100?: string;
};
export type SongDeps = {
  lookup: (id: number) => Promise<ITunesLookup | null>;
  previewOk: (url: string) => Promise<boolean>;
};

export const itunesDeps: SongDeps = {
  async lookup(id) {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${id}`);
    if (!r.ok) throw new Error(`iTunes ${r.status}`);
    const j = (await r.json()) as {
      results?: Array<ITunesLookup & { wrapperType?: string; kind?: string }>;
    };
    return (j.results ?? []).find((t) => t.trackId === id && t.kind === "song") ?? null;
  },
  async previewOk(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" || !/(^|\.)(apple\.com|mzstatic\.com)$/.test(u.hostname))
        return false;
      const r = await fetch(url, { headers: { Range: "bytes=0-1023" } });
      await r.body?.cancel();
      return (
        (r.status === 200 || r.status === 206) &&
        (r.headers.get("content-type") ?? "").startsWith("audio/")
      );
    } catch {
      return false;
    }
  },
};

const SONG_MSG: Record<string, (d: { date?: string; number?: number }) => string> = {
  not_future: () => "Razporejam lahko samo prihodnje dni.",
  invalid_input: () => "Manjkajo podatki o pesmi.",
  date_taken: () =>
    "Ta dan že ima pesem. Nič ni bilo spremenjeno; zamenjava je mogoča samo v Koledarju.",
  track_used: (d) => `Ta posnetek je že razporejen na ${d.date}. Nič ni bilo spremenjeno.`,
  song_used: (d) =>
    `Pesem z istim naslovom in izvajalcem je že na ${d.date}. Nič ni bilo spremenjeno.`,
  archive_exists: (d) =>
    `Ta posnetek je že v arhivu kot Odmev #${d.number}${d.date ? ` (${d.date})` : ""}. Nič ni bilo spremenjeno.`,
  archive_date_taken: (d) => `Arhiv za ta dan že ima Odmev #${d.number}. Nič ni bilo spremenjeno.`,
};

export async function scheduleSong(
  sb: Sb,
  input: {
    date: string;
    itunesId: number;
    hint: string;
    clipStartMs: number;
    auditioned: boolean;
    candidate?: number | null | undefined;
  },
  deps: SongDeps = itunesDeps,
  today = ljubljanaToday(),
): Promise<Result<{ number: number | null; title: string; artist: string }>> {
  if (!DATE_RE.test(input.date) || input.date <= today)
    return fail("not_future", SONG_MSG["not_future"]!({}));
  if (!input.auditioned)
    return fail("not_auditioned", "Najprej poslušaj odlomek in potrdi, da je posnetek pravi.");
  if (
    !Number.isInteger(input.clipStartMs) ||
    input.clipStartMs < 0 ||
    input.clipStartMs > MAX_CLIP_START_MS
  ) {
    return fail(
      "clip_range",
      `Začetek odlomka je lahko največ pri ${MAX_CLIP_START_MS / 1000} s, da ostane prostora za najdaljši odlomek.`,
    );
  }
  let track: ITunesLookup | null;
  try {
    track = await deps.lookup(input.itunesId);
  } catch {
    return fail("lookup_failed", "iTunes trenutno ne odgovarja. Poskusi znova.");
  }
  if (!track) return fail("not_found", "Tega posnetka v iTunes ni več.");
  if (!track.previewUrl || !(await deps.previewOk(track.previewUrl))) {
    return fail("no_preview", "Posnetek nima delujočega predogleda, zato ga ne morem razporediti.");
  }
  const hp = hintProblem(input.hint, track.trackName, track.artistName);
  if (hp) return fail("bad_hint", hp);

  const { data, error } = await sb.rpc("top5_editorial_schedule_song", {
    p_date: input.date,
    p_title: track.trackName,
    p_artist: track.artistName,
    p_preview_url: track.previewUrl,
    p_artwork_url: (track.artworkUrl100
      ? track.artworkUrl100.replace("100x100", "300x300")
      : null) as string,
    p_itunes_id: input.itunesId,
    p_category: input.hint.trim(),
    p_clip_start_ms: input.clipStartMs,
  });
  if (error) return fail("db_error", `Baza je zavrnila vpis: ${error.message}`);
  const r = (data ?? {}) as { ok?: boolean; code?: string; date?: string; number?: number };
  if (!r.ok)
    return fail(r.code ?? "unknown", (SONG_MSG[r.code ?? ""] ?? (() => "Vpis ni uspel."))(r));

  // Odločitev zapišemo šele po uspešnem vpisu.
  await writeReview(sb, input.date, "games", "odmev", {
    status: "scheduled",
    at: new Date().toISOString(),
    ref: String(input.itunesId),
    note: input.candidate == null ? "ročno iskanje" : `predlog ${input.candidate + 1}`,
  });
  return { ok: true, number: r.number ?? null, title: track.trackName, artist: track.artistName };
}

/* ------------------------------ Misel ------------------------------ */

export async function approveQuote(
  sb: Sb,
  date: string,
  today = ljubljanaToday(),
): Promise<Result<{ text: string; created: boolean }>> {
  if (!DATE_RE.test(date) || date <= today)
    return fail("not_future", "Potrjujem lahko samo misli za prihodnje dni.");
  const { data: row, error } = await sb
    .from("top5_editorial_queue")
    .select("payload")
    .eq("puzzle_date", date)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const p = payloadSchema.safeParse(row?.payload ?? {});
  if (!p.success || !p.data.quote) return fail("not_found", "Za ta dan v čakalnici ni misli.");
  const text = composeQuoteText(p.data.quote);
  const res = await sb.rpc("top5_editorial_approve_quote", { p_date: date, p_text: text });
  if (res.error) return fail("db_error", `Baza je zavrnila vpis: ${res.error.message}`);
  const r = (res.data ?? {}) as {
    ok?: boolean;
    code?: string;
    quote_id?: string;
    created?: boolean;
  };
  if (!r.ok) {
    return fail(
      r.code ?? "unknown",
      r.code === "quote_exists"
        ? "Ta dan že ima misel. Nič ni bilo spremenjeno."
        : "Misli ni bilo mogoče potrditi.",
    );
  }
  await writeReview(sb, date, "games", "quote", {
    status: "approved",
    at: new Date().toISOString(),
    ...(r.quote_id ? { ref: r.quote_id } : {}),
  });
  return { ok: true, text, created: r.created === true };
}
