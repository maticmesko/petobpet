// Preizkus z bazo: teče SAMO proti lokalni bazi osnutka (127.0.0.1). Na produkciji se preskoči.
// Uporablja izmišljene podatke na dneh v letu 2099 in jih na koncu pobriše.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  approveQuote,
  importPayloads,
  loadWeek,
  scheduleSong,
  setReview,
  type SongDeps,
} from "@/lib/editorial-queue.server";
import { parseImport } from "@/lib/editorial-queue";

const url = process.env["SUPABASE_URL"] ?? "";
const key = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url) && !!key;

const D1 = "2099-01-05",
  D2 = "2099-01-06",
  TAKEN = "2099-01-07";
const ID_A = 990000001,
  ID_B = 990000002,
  ID_TAKEN = 990000003;
const tracks: Record<number, { trackName: string; artistName: string; previewUrl?: string }> = {
  [ID_A]: {
    trackName: "Sintetična pesem",
    artistName: "Testni izvajalec",
    previewUrl: "https://audio-ssl.itunes.apple.com/test-a.m4a",
  },
  [ID_B]: {
    trackName: "Sinteticna  Pesem!",
    artistName: "testni izvajalec",
    previewUrl: "https://audio-ssl.itunes.apple.com/test-b.m4a",
  },
  [ID_TAKEN]: { trackName: "Brez predogleda", artistName: "Nekdo" },
};
const deps: SongDeps = {
  lookup: async (id) => (tracks[id] ? { trackId: id, ...tracks[id]! } : null),
  previewOk: async () => true,
};
const song = (
  date: string,
  itunesId: number,
  over: Partial<{ hint: string; clipStartMs: number; auditioned: boolean }> = {},
) => ({ date, itunesId, hint: "Sintetični namig", clipStartMs: 1000, auditioned: true, ...over });

describe.skipIf(!local)("uredniška čakalnica — baza osnutka", () => {
  let sb: SupabaseClient<Database>;
  const cleanup = async () => {
    const dates = [D1, D2, TAKEN];
    await sb.from("daily_song").delete().in("puzzle_date", dates);
    await sb
      .from("puzzle_archive_entries")
      .delete()
      .eq("game_type", "odmev")
      .in("puzzle_id", [ID_A, ID_B, ID_TAKEN].map(String));
    const { data: dp } = await sb.from("daily_puzzles").select("quote_id").in("puzzle_date", dates);
    await sb.from("daily_puzzles").delete().in("puzzle_date", dates);
    const ids = (dp ?? []).map((r) => r.quote_id).filter((x): x is string => !!x);
    if (ids.length) await sb.from("praise_lines").delete().in("id", ids);
    await sb.from("praise_lines").delete().like("text", "Sintetična misel%");
    await sb.from("top5_editorial_queue").delete().in("puzzle_date", dates);
  };
  beforeAll(async () => {
    sb = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await cleanup();
  });
  afterAll(cleanup);

  const week = async () => loadWeek(sb, D1);
  const payload = (hint: string) =>
    parseImport([
      {
        puzzle_date: D1,
        payload: {
          odmev: [{ artist: "Testni izvajalec", title: "Sintetična pesem", hint }],
          quote: { text: "Sintetična misel.", author: "Preizkus" },
          manual_tasks: [{ game: "planinka", reason: "Izberi vrh" }],
        },
      },
    ]).items;

  it("uvoz je idempotenten in ohrani uredniške odločitve", async () => {
    expect((await importPayloads(sb, payload("Prvi namig"), true))[0]?.action).toBe("new");
    expect((await week())[0]?.inQueue).toBe(false); // predogled ne piše
    expect((await importPayloads(sb, payload("Prvi namig"), false))[0]?.action).toBe("new");
    expect((await importPayloads(sb, payload("Prvi namig"), false))[0]?.action).toBe("unchanged");

    const day = (await week())[0]!;
    const taskKeyOf = Object.keys(
      (
        await setReview(sb, {
          date: D1,
          scope: "tasks",
          key: "planinka|izberivrh",
          status: "reviewed",
        })
      ).ok
        ? { "planinka|izberivrh": 1 }
        : {},
    );
    expect(taskKeyOf).toEqual(["planinka|izberivrh"]);
    expect(day.payload.odmev[0]?.hint).toBe("Prvi namig");

    const again = await importPayloads(sb, payload("Drugi namig"), false);
    expect(again[0]).toMatchObject({ action: "changed", decisionsKept: 1 });
    const after = (await week())[0]!;
    expect(after.payload.odmev[0]?.hint).toBe("Drugi namig");
    expect(after.review.tasks?.["planinka|izberivrh"]?.status).toBe("reviewed");

    // Tudi surov SQL-jev upsert s praznim review_state odločitev ne pobriše.
    await sb
      .from("top5_editorial_queue")
      .upsert({ puzzle_date: D1, payload: after.payload as never, review_state: {} });
    expect((await week())[0]?.review.tasks?.["planinka|izberivrh"]?.status).toBe("reviewed");
  });

  it("»preverjeno« ni mogoče brez dejanske dodelitve", async () => {
    const r = await setReview(sb, {
      date: D1,
      scope: "games",
      key: "povezave",
      status: "verified",
    });
    expect(r).toMatchObject({ ok: false, code: "not_assigned" });
  });

  it("pesem: zavrne neposlušano, pozen odlomek, slab namig, manjkajoč predogled in pretekli dan", async () => {
    expect(await scheduleSong(sb, song(D1, ID_A, { auditioned: false }), deps)).toMatchObject({
      ok: false,
      code: "not_auditioned",
    });
    expect(await scheduleSong(sb, song(D1, ID_A, { clipStartMs: 25_000 }), deps)).toMatchObject({
      ok: false,
      code: "clip_range",
    });
    expect(
      await scheduleSong(sb, song(D1, ID_A, { hint: "Sintetična pesem prihaja" }), deps),
    ).toMatchObject({ ok: false, code: "bad_hint" });
    expect(await scheduleSong(sb, song(D1, ID_TAKEN), deps)).toMatchObject({
      ok: false,
      code: "no_preview",
    });
    expect(await scheduleSong(sb, song("2020-01-01", ID_A), deps)).toMatchObject({
      ok: false,
      code: "not_future",
    });
    expect((await week())[0]?.schedule.song).toBeNull();
    expect((await week())[0]?.review.games?.["odmev"]).toBeUndefined();
  });

  it("pesem: vpiše na prazen dan skupaj z arhivsko številko, v arhivu je namig", async () => {
    const r = await scheduleSong(sb, song(D1, ID_A), deps);
    expect(r.ok).toBe(true);
    const day = (await week())[0]!;
    expect(day.schedule.song).toMatchObject({
      title: "Sintetična pesem",
      category: "Sintetični namig",
      itunesId: ID_A,
      clipStartMs: 1000,
    });
    expect(day.schedule.song?.archiveNumber).toBeGreaterThan(0);
    expect(day.review.games?.["odmev"]).toMatchObject({ status: "scheduled", ref: String(ID_A) });
    const { data: arch } = await sb
      .from("puzzle_archive_entries")
      .select("title, publication_date, status")
      .eq("game_type", "odmev")
      .eq("puzzle_id", String(ID_A));
    expect(arch).toEqual([
      { title: "Sintetični namig", publication_date: D1, status: "scheduled" },
    ]);
  });

  it("pesem: zaseden dan in ista pesem na drugem dnevu se zavrneta brez sprememb", async () => {
    expect(await scheduleSong(sb, song(D1, ID_B), deps)).toMatchObject({
      ok: false,
      code: "date_taken",
    });
    expect(await scheduleSong(sb, song(D2, ID_A), deps)).toMatchObject({
      ok: false,
      code: "track_used",
    });
    // drug ID, a isti naslov in izvajalec po normalizaciji
    expect(await scheduleSong(sb, song(D2, ID_B), deps)).toMatchObject({
      ok: false,
      code: "song_used",
    });
    const days = await week();
    expect(days[0]?.schedule.song?.itunesId).toBe(ID_A);
    expect(days[1]?.schedule.song).toBeNull();
    const { count } = await sb
      .from("puzzle_archive_entries")
      .select("id", { count: "exact", head: true })
      .eq("game_type", "odmev")
      .in("puzzle_id", [String(ID_A), String(ID_B)]);
    expect(count).toBe(1);
  });

  it("misel: vpiše samo, če dan nima misli, in ne dotakne ostalih stolpcev", async () => {
    const first = await approveQuote(sb, D1);
    expect(first).toMatchObject({ ok: true, text: "Sintetična misel. — Preizkus", created: true });
    expect((await week())[0]?.schedule.quote?.text).toBe("Sintetična misel. — Preizkus");
    expect(await approveQuote(sb, D1)).toMatchObject({ ok: false, code: "quote_exists" });

    await sb
      .from("daily_puzzles")
      .insert({ puzzle_date: TAKEN, editor_name: "Sintetični urednik" });
    await sb.from("top5_editorial_queue").insert({
      puzzle_date: TAKEN,
      payload: { quote: { text: "Sintetična misel.", author: "Preizkus" } },
    });
    expect(await approveQuote(sb, TAKEN)).toMatchObject({ ok: true, created: false }); // ista misel se ne podvoji
    const { data: row } = await sb
      .from("daily_puzzles")
      .select("editor_name, quote_id")
      .eq("puzzle_date", TAKEN)
      .single();
    expect(row?.editor_name).toBe("Sintetični urednik");
    expect(row?.quote_id).toBeTruthy();
    const { count } = await sb
      .from("praise_lines")
      .select("id", { count: "exact", head: true })
      .eq("text", "Sintetična misel. — Preizkus");
    expect(count).toBe(1);
  });

  it("čakalnica ni dosegljiva z javnim ključem", async () => {
    const anonKey =
      process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"] ?? "";
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const read = await anon.from("top5_editorial_queue").select("puzzle_date");
    expect(read.data ?? []).toEqual([]);
    const rpc = await anon.rpc("top5_editorial_schedule_song", {
      p_date: D2,
      p_title: "x",
      p_artist: "y",
      p_preview_url: "https://x",
      p_artwork_url: "",
      p_itunes_id: 1,
      p_category: "z",
      p_clip_start_ms: 0,
    });
    expect(rpc.error).toBeTruthy();
    expect((await week())[1]?.schedule.song).toBeNull();
  });
});
