/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Pripravljenost dneva + SOS mehanizmi.
 *
 * 1) `evaluateDay` preveri, ali so za dani datum pripravljene vse pet ugank.
 * 2) `repairDay` (SOS) manjkajoče uganke samodejno nadomesti s še neuporabljenimi
 *    ali ponovljenimi ugankami iz baze — nikoli se ne sme zgoditi, da za dan ni
 *    uganke. Ponovitev je vedno KOPIJA: stari dan v arhivu svojo uganko obdrži.
 *    Izjema je Planinka: ob prazni zalogi dobi dan novo mrežo, izračunano iz datuma.
 * 3) `runReadinessCheck` (cron ob 00:00) najprej popravi, kar se popraviti da,
 *    nato pošlje adminu poročilo, če kaj manjka ali če se uganke ponavljajo.
 */

import { formatDateGenitive } from "./time";
import { eventContentKey, pickLeastRecent, planinkaForNewDay, songKey } from "./readiness-pick";

export type GameKey = "povezave" | "casovnica" | "vijuga" | "planinka" | "odmev";

const GAMES: GameKey[] = ["povezave", "casovnica", "vijuga", "planinka", "odmev"];

const LABELS: Record<GameKey, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  planinka: "Planinka",
  odmev: "Odmev",
};

const EVENT_COL: Record<Exclude<GameKey, "odmev">, string> = {
  povezave: "povezave_event_id",
  casovnica: "casovnica_event_id",
  vijuga: "vijuga_event_id",
  planinka: "planinka_event_id",
};

const EVENT_TABLE: Record<Exclude<GameKey, "odmev">, string> = {
  povezave: "povezave_events",
  casovnica: "casovnica_events",
  vijuga: "vijuga_events",
  planinka: "planinka_events",
};

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export type GameStatus = {
  game: GameKey;
  ok: boolean;
  /** "urejeno" = admin izbral, "sos" = nadomeščeno, "manjka" = ni na voljo */
  source: "urejeno" | "sos" | "manjka";
  note?: string;
  /** Zaloge ni bilo, zato se ponavlja že objavljena uganka. */
  reused?: boolean;
};

export type DayReadiness = {
  date: string;
  ready: boolean;
  games: GameStatus[];
};

/** Preveri stanje dneva brez sprememb v bazi. */
export async function evaluateDay(date: string): Promise<DayReadiness> {
  const sb = await admin();
  const { data: daily } = await sb
    .from("daily_puzzles")
    .select("*")
    .eq("puzzle_date", date)
    .maybeSingle();

  const games: GameStatus[] = [];

  for (const g of GAMES) {
    if (g === "odmev") {
      const { data: song } = await sb
        .from("daily_song")
        .select("puzzle_date")
        .eq("puzzle_date", date)
        .maybeSingle();
      games.push({ game: g, ok: !!song, source: song ? "urejeno" : "manjka" });
      continue;
    }
    const id = (daily?.[EVENT_COL[g]] as string | null) ?? null;
    if (!id) {
      games.push({ game: g, ok: false, source: "manjka", note: "za ta dan ni izbrane uganke" });
      continue;
    }
    const { data: row } = await sb.from(EVENT_TABLE[g]).select("id").eq("id", id).maybeSingle();
    games.push(
      row
        ? { game: g, ok: true, source: "urejeno" }
        : { game: g, ok: false, source: "manjka", note: "izbrana uganka ne obstaja več" },
    );
  }

  return { date, ready: games.every((x) => x.ok), games };
}

/**
 * Poišči nadomestno uganko: najprej še neuporabljeno, sicer ponovi tisto, ki je
 * bila objavljena najdlje nazaj. Unikatni indeksi dovolijo eno objavo na zapis,
 * zato ponovitev shranimo kot nov zapis z isto vsebino.
 */
async function pickReplacementEvent(
  sb: any,
  game: Exclude<GameKey, "odmev">,
  allowReuse: boolean,
): Promise<{ id: string; reused: boolean } | null> {
  const col = EVENT_COL[game];
  const { data: usedRows } = await sb
    .from("daily_puzzles")
    .select(`puzzle_date, ${col}`)
    .not(col, "is", null)
    .order("puzzle_date", { ascending: true });
  const usedOn = new Map<string, string>();
  for (const r of (usedRows ?? []) as any[]) usedOn.set(r[col] as string, r.puzzle_date as string);

  const { data: all } = await sb
    .from(EVENT_TABLE[game])
    .select("*")
    .order("created_at", { ascending: true })
    .limit(2000);
  const rows = (all ?? []) as Array<Record<string, unknown> & { id: string }>;

  const pick = pickLeastRecent(rows, eventContentKey, (r) => usedOn.get(r.id));
  if (!pick) return null;
  if (pick.lastUsed === null) return { id: pick.row.id, reused: false };
  // Za pretekle datume ponovitev ne ustvarjamo.
  if (!allowReuse) return null;
  const fresh = game === "planinka";
  if (pick.free && !fresh) return { id: pick.free.id, reused: true };
  const { id: _id, created_at: _created, updated_at: _updated, ...row } = pick.row;
  const content = fresh ? planinkaForNewDay(row) : row;
  const { data: copy, error } = await sb
    .from(EVENT_TABLE[game])
    .insert(content)
    .select("id")
    .single();
  if (error || !copy) {
    console.error(`[SOS] ${game}:`, error?.message ?? "kopija ni uspela");
    return null;
  }
  return { id: copy.id as string, reused: !fresh };
}

/**
 * SOS: ponovi pesem, ki je bila na sporedu najdlje nazaj. Stari dan jo obdrži.
 * Indeks na itunes_track_id dovoli vsako skladbo enkrat, zato je pri ponovitvi prazen.
 */
async function repairOdmev(sb: any, date: string, allowReuse: boolean): Promise<boolean> {
  if (!allowReuse) return false;
  const { data: rows } = await sb
    .from("daily_song")
    .select("*")
    .neq("puzzle_date", date)
    .order("puzzle_date", { ascending: true });
  const songs = (rows ?? []) as Array<Record<string, unknown> & { puzzle_date: string }>;
  const src = pickLeastRecent(songs, songKey, (r) => r.puzzle_date)?.row;
  if (!src) return false;
  const { error } = await sb.from("daily_song").upsert(
    {
      puzzle_date: date,
      title: src.title,
      artist: src.artist,
      preview_url: src.preview_url,
      artwork_url: src.artwork_url,
      itunes_track_id: null,
      category: src.category,
      clip_start_ms: src.clip_start_ms ?? 0,
    },
    { onConflict: "puzzle_date" },
  );
  if (error) console.error("[SOS] odmev:", error.message);
  return !error;
}

/**
 * SOS popravilo dneva: manjkajoče uganke nadomesti s starimi/neuporabljenimi.
 * Vrne stanje po popravilu.
 */
export async function repairDay(
  date: string,
  opts?: { allowReuse?: boolean },
): Promise<DayReadiness> {
  const allowReuse = opts?.allowReuse !== false;
  const before = await evaluateDay(date);
  if (before.ready) return before;

  const sb = await admin();
  const patch: Record<string, unknown> = {};
  const repaired = new Map<GameKey, { reused: boolean }>();
  const failed = new Map<GameKey, string>();

  for (const s of before.games) {
    if (s.ok) continue;
    if (s.game === "odmev") {
      const ok = await repairOdmev(sb, date, allowReuse);
      if (ok) repaired.set("odmev", { reused: true });
      else failed.set("odmev", "v bazi ni nobene pesmi za nadomestitev");
      continue;
    }
    const pick = await pickReplacementEvent(sb, s.game as Exclude<GameKey, "odmev">, allowReuse);
    if (pick) {
      patch[EVENT_COL[s.game as Exclude<GameKey, "odmev">]] = pick.id;
      repaired.set(s.game, { reused: pick.reused });
    } else {
      failed.set(s.game, "v bazi ni nobene uganke za nadomestitev");
    }
  }

  if (Object.keys(patch).length > 0) {
    const { error } = await sb
      .from("daily_puzzles")
      .upsert({ puzzle_date: date, ...patch }, { onConflict: "puzzle_date" });
    if (error) console.error("[SOS] daily_puzzles:", error.message);
  }

  const after = await evaluateDay(date);
  return {
    ...after,
    games: after.games.map((s) => {
      const fix = repaired.get(s.game);
      if (s.ok && fix) {
        const note = fix.reused ? "zaloga je prazna, ponovljena stara uganka" : "vzeto iz zaloge";
        return { ...s, source: "sos" as const, reused: fix.reused, note };
      }
      if (!s.ok && failed.has(s.game)) return { ...s, note: failed.get(s.game)! };
      return s;
    }),
  };
}

function adminRecipients(): string[] {
  const raw = process.env["ADMIN_ALERT_EMAIL"] ?? "info@5ob5.si";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Poročilo adminu — pošlje se le, če kaj ni bilo v redu. */
export async function sendReadinessAlert(state: DayReadiness, opts?: { repaired: boolean }) {
  const { sendEmail } = await import("./email.server");
  const { readinessAlertEmail } = await import("./email-templates.server");
  const rendered = readinessAlertEmail({
    date: state.date,
    dateLabel: formatDateGenitive(state.date),
    ready: state.ready,
    rows: state.games.map((g) => ({
      label: LABELS[g.game],
      source: g.source,
      ok: g.ok,
      note: g.note,
    })),
    repaired: !!opts?.repaired,
  });
  for (const to of adminRecipients()) {
    await sendEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      kind: "pripravljenost",
    });
  }
}

/**
 * Cron ob 00:00: preveri dan, ki gre v objavo ob 05:00 (današnji koledarski
 * datum), izvedi SOS popravilo in obvesti admina, če je bilo kaj narobe.
 */
export async function runReadinessCheck(date: string) {
  // Pravilo: če za prihodnji dan katera od petih obveznih ugank ni planirana,
  // jo vnaprej napolnimo iz arhiva/zaloge (najprej neuporabljene, nato najstarejše).
  const prefill = await prefillUpcoming(date, 3);

  // Opozorilo gre ven, ko dan ni pripravljen ali ko je zaloga prazna in se uganke
  // ponavljajo. Prej ga ni bilo nikoli, ker je bil dan do preverjanja že zapolnjen.
  const troubled = prefill.filter((s) => !s.ready || s.games.some((g) => g.reused));
  for (const s of troubled) {
    await sendReadinessAlert(s, { repaired: s.games.some((g) => g.source === "sos") });
  }
  const state = prefill[0];
  return { date, ready: state.ready, alerted: troubled.length > 0, state, prefill };
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Vnaprej napolni naslednjih `days` dni (vključno z `from`), da nikoli ni luknje. */
export async function prefillUpcoming(from: string, days = 3) {
  const out: DayReadiness[] = [];
  // repairDay pripravljenega dneva ne spreminja.
  for (let i = 0; i < days; i++) out.push(await repairDay(addDays(from, i)));
  return out;
}
