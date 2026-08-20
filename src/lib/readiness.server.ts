/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Pripravljenost dneva + SOS mehanizmi.
 *
 * 1) `evaluateDay` preveri, ali so za dani datum pripravljene vse pet ugank.
 * 2) `repairDay` (SOS) manjkajoče uganke samodejno nadomesti s starimi ali
 *    še neuporabljenimi uankami iz baze — nikoli se ne sme zgoditi, da za
 *    dan ni uganke.
 * 3) `runReadinessCheck` (cron ob 00:00) najprej popravi, kar se popraviti da,
 *    nato pošlje adminu poročilo, če je bilo kaj narobe.
 */

import { formatDateGenitive } from "./time";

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

/** Poišči nadomestno uganko: najprej še neuporabljeno, sicer najstarejšo uporabljeno. */
async function pickReplacementEvent(
  sb: any,
  game: Exclude<GameKey, "odmev">,
  allowSteal: boolean,
): Promise<string | null> {
  const col = EVENT_COL[game];
  const { data: usedRows } = await sb
    .from("daily_puzzles")
    .select(`puzzle_date, ${col}`)
    .not(col, "is", null)
    .order("puzzle_date", { ascending: true });

  const used = new Map<string, string>(); // id -> najstarejši datum uporabe
  for (const r of (usedRows ?? []) as any[]) {
    const id = r[col] as string;
    if (id && !used.has(id)) used.set(id, r.puzzle_date as string);
  }

  const { data: all } = await sb
    .from(EVENT_TABLE[game])
    .select("id, created_at")
    .order("created_at", { ascending: true })
    .limit(2000);
  const rows = ((all ?? []) as any[]).map((r) => r.id as string);
  if (rows.length === 0) return null;

  const unused = rows.find((id) => !used.has(id));
  if (unused) return unused;
  // Brez "kraje" pri drugih dnevih (npr. za pretekle datume) ne gremo naprej.
  if (!allowSteal) return null;

  // Vse je že bilo v uporabi — vzemi tisto, ki je bila uporabljena najdlje nazaj,
  // in jo sprosti pri starem dnevu (unikatni indeksi dovolijo eno uporabo).
  let best: string | null = null;
  let bestDate = "9999-12-31";
  for (const id of rows) {
    const d = used.get(id) ?? "0000-01-01";
    if (d < bestDate) {
      bestDate = d;
      best = id;
    }
  }
  if (best) {
    await sb
      .from("daily_puzzles")
      .update({ [col]: null })
      .eq(col, best);
  }
  return best;
}

/** SOS: prekopiraj staro pesem na dani datum (in jo sprosti pri starem dnevu). */
async function repairOdmev(sb: any, date: string, allowSteal: boolean): Promise<boolean> {
  const { data: rows } = await sb
    .from("daily_song")
    .select("*")
    .neq("puzzle_date", date)
    .order("puzzle_date", { ascending: true })
    .limit(1);
  const src = ((rows ?? []) as any[])[0];
  if (!src) return false;
  if (!allowSteal) return false;
  // Unikatni indeks na itunes_track_id — staro objavo sprostimo.
  await sb.from("daily_song").delete().eq("puzzle_date", src.puzzle_date);
  const { error } = await sb.from("daily_song").upsert(
    {
      puzzle_date: date,
      title: src.title,
      artist: src.artist,
      preview_url: src.preview_url,
      artwork_url: src.artwork_url,
      itunes_track_id: src.itunes_track_id,
      category: src.category,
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
  opts?: { allowSteal?: boolean },
): Promise<DayReadiness> {
  const allowSteal = opts?.allowSteal !== false;
  const before = await evaluateDay(date);
  if (before.ready) return before;

  const sb = await admin();
  const patch: Record<string, unknown> = {};
  const repaired = new Set<GameKey>();
  const failed = new Map<GameKey, string>();

  for (const s of before.games) {
    if (s.ok) continue;
    if (s.game === "odmev") {
      const ok = await repairOdmev(sb, date, allowSteal);
      if (ok) repaired.add("odmev");
      else failed.set("odmev", "v bazi ni nobene pesmi za nadomestitev");
      continue;
    }
    const id = await pickReplacementEvent(sb, s.game as Exclude<GameKey, "odmev">, allowSteal);
    if (id) {
      patch[EVENT_COL[s.game as Exclude<GameKey, "odmev">]] = id;
      repaired.add(s.game);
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
      if (s.ok && repaired.has(s.game))
        return { ...s, source: "sos" as const, note: "SOS nadomestilo" };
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

  const before = await evaluateDay(date);
  if (before.ready) {
    return { date, ready: true, alerted: false, state: before, prefill };
  }
  const after = await repairDay(date);
  await sendReadinessAlert(after, { repaired: after.games.some((g) => g.source === "sos") });
  return { date, ready: after.ready, alerted: true, state: after, prefill };
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Vnaprej napolni naslednjih `days` dni (vključno z `from`), da nikoli ni luknje. */
export async function prefillUpcoming(from: string, days = 3) {
  const out: Array<{ date: string; ready: boolean }> = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const state = await evaluateDay(d);
    if (state.ready) {
      out.push({ date: d, ready: true });
      continue;
    }
    const after = await repairDay(d);
    out.push({ date: d, ready: after.ready });
  }
  return out;
}
