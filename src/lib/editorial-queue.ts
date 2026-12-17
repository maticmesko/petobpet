// Uredniška čakalnica (tedenski uvoz) — čista logika in tipi, varni za brskalnik in strežnik.
// Pogodba za uvoz je opisana v docs/uredniska-cakalnica.md.
import { z } from "zod";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Odmev predvaja odlomke 0,1–10 s; iTunes predogled traja 30 s, zato začetek največ pri 20 s. */
export const ODMEV_LONGEST_STAGE_MS = 10_000;
export const ODMEV_PREVIEW_MS = 30_000;
export const MAX_CLIP_START_MS = ODMEV_PREVIEW_MS - ODMEV_LONGEST_STAGE_MS;
export const MAX_HINT_WORDS = 5;

const text = (max: number) => z.string().trim().max(max);

export const odmevCandidateSchema = z.object({
  artist: text(300).min(1),
  title: text(300).min(1),
  hint: text(200).default(""),
  connection: text(1000).default(""),
  recognition: text(1000).default(""),
  difficulty: z.union([z.number(), z.string()]).optional(),
  source: text(1000).optional(),
  preferred: z.boolean().optional(),
  itunesId: z.number().int().positive().optional(),
  previewUrl: z.string().url().optional(),
  artworkUrl: z.string().url().optional(),
  clipStartMs: z.number().int().min(0).max(MAX_CLIP_START_MS).optional(),
});
export type OdmevCandidate = z.infer<typeof odmevCandidateSchema>;

export const quoteSchema = z.object({
  text: text(400).min(3),
  author: text(200).default(""),
  source: text(500).default(""),
  translation: text(500).default(""),
  why: text(1000).default(""),
});
export type QueueQuote = z.infer<typeof quoteSchema>;

export const payloadSchema = z.object({
  odmev: z.array(odmevCandidateSchema).max(5).default([]),
  quote: quoteSchema.optional(),
  talkabout: z
    .object({ main: text(1000).default(""), reserves: z.array(text(1000)).max(10).default([]) })
    .optional(),
  notes: text(4000).default(""),
  manual_tasks: z
    .array(z.object({ game: text(40).min(1), reason: text(1000).min(1) }))
    .max(30)
    .default([]),
  difficulty: z.number().min(0).max(10).optional(),
});
export type QueuePayload = z.infer<typeof payloadSchema>;

export type ReviewStatus = "scheduled" | "kept" | "approved" | "verified" | "reviewed" | "skipped";
export type ReviewEntry = { status: ReviewStatus; at: string; note?: string; ref?: string };
export type ReviewState = {
  games?: Record<string, ReviewEntry>;
  tasks?: Record<string, ReviewEntry>;
};

export const SCHEDULE_GAMES = ["povezave", "casovnica", "vijuga", "planinka"] as const;
export type ScheduleGame = (typeof SCHEDULE_GAMES)[number];
export const GAME_LABEL: Record<string, string> = {
  odmev: "Odmev",
  quote: "Misel dneva",
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  planinka: "Planinka",
  preklop: "Preklop",
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Skandinavka",
};

export type DaySchedule = {
  song: null | {
    title: string;
    artist: string;
    category: string;
    previewUrl: string;
    artworkUrl: string | null;
    itunesId: number | null;
    clipStartMs: number;
    archiveNumber: number | null;
  };
  quote: null | { id: string; text: string };
  games: Record<ScheduleGame, null | { id: string; name: string }>;
};
export type QueueDay = {
  date: string;
  inQueue: boolean;
  payload: QueuePayload;
  payloadIssues: string[];
  review: ReviewState;
  schedule: DaySchedule;
  updatedAt: string | null;
};

/* ------------------------------ pomožno ------------------------------ */

export function normSong(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}
export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/** Namig: 1–5 besed in ne sme izdati izvajalca ali naslova. Vrne opis napake ali null. */
export function hintProblem(hint: string, title: string, artist: string): string | null {
  const h = hint.trim();
  if (!h) return "Namig je obvezen.";
  if (countWords(h) > MAX_HINT_WORDS) return `Namig ima lahko največ ${MAX_HINT_WORDS} besed.`;
  if (h.length > 120) return "Namig je predolg.";
  const n = normSong(h);
  for (const secret of [title, artist]) {
    const s = normSong(secret);
    if (s.length >= 4 && n.includes(s)) return "Namig izdaja naslov ali izvajalca.";
  }
  return null;
}

const VERSION_RE =
  /\b(live|v živo|remix|mix|edit|remaster(ed)?|karaoke|instrumental|acoustic|akusti\w+|cover|tribute|version|verzija|demo|re-?recorded|sped up|slowed|mono|stereo)\b/i;

export type TrackMatch = { level: "exact" | "version" | "partial" | "other"; flags: string[] };

/** Primerja uredniški predlog z zadetkom iz iTunes. Ne ocenjuje kakovosti, samo istovetnost. */
export function classifyTrack(
  cand: { artist: string; title: string },
  track: { trackName: string; artistName: string; collectionName?: string | null },
): TrackMatch {
  const flags: string[] = [];
  const extra = `${track.trackName} ${track.collectionName ?? ""}`.replace(cand.title, " ");
  const m = extra.match(VERSION_RE);
  if (m && !VERSION_RE.test(cand.title)) flags.push(m[0].toLowerCase());
  const titleBase = track.trackName.replace(/\s*[([].*$/, "").replace(/\s+-\s+.*$/, "");
  const tEq =
    normSong(track.trackName) === normSong(cand.title) ||
    normSong(titleBase) === normSong(cand.title);
  const a = normSong(track.artistName),
    ca = normSong(cand.artist);
  const aEq = a === ca;
  const aPart = !aEq && ca.length >= 3 && (a.includes(ca) || ca.includes(a));
  if (aPart) flags.push("drug zapis izvajalca");
  if (tEq && aEq) return { level: flags.length ? "version" : "exact", flags };
  if (tEq && aPart) return { level: "version", flags };
  if (tEq || aEq)
    return { level: "partial", flags: [...flags, tEq ? "drug izvajalec" : "drug naslov"] };
  return { level: "other", flags };
}

/** Besedilo misli, kot gre v praise_lines.text: besedilo — Avtor. */
export function composeQuoteText(q: Pick<QueueQuote, "text" | "author">): string {
  const t = q.text
    .trim()
    .replace(/^[„“"«»']+|[“”"«»']+$/g, "")
    .trim();
  const a = q.author.trim();
  return a ? `${t} — ${a}` : t;
}

export function taskKey(t: { game: string; reason: string }): string {
  return `${t.game.trim().toLowerCase()}|${normSong(t.reason).slice(0, 80)}`;
}

export function mergeReview(
  state: ReviewState,
  scope: "games" | "tasks",
  key: string,
  entry: ReviewEntry | null,
): ReviewState {
  const bucket = { ...(state[scope] ?? {}) };
  if (entry) bucket[key] = entry;
  else delete bucket[key];
  return { ...state, [scope]: bucket };
}

/** Ponedeljek tedna, v katerem je dan. */
export function weekStart(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Današnji koledarski dan v Ljubljani (enako kot v bazi). */
export function ljubljanaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Ljubljana" }).format(now);
}

export type PendingItem = {
  key: string;
  game: string;
  kind: "missing" | "choose" | "check" | "approve" | "task";
  label: string;
};

const DONE: ReviewStatus[] = ["scheduled", "kept", "approved", "verified", "reviewed", "skipped"];
const done = (e: ReviewEntry | undefined) => !!e && DONE.includes(e.status);

/** Odprta opravila dneva: izhaja iz dejanskega razporeda, ne samo iz oznak urednika. */
export function pendingForDay(
  day: Pick<QueueDay, "payload" | "review" | "schedule">,
): PendingItem[] {
  const out: PendingItem[] = [];
  const g = day.review.games ?? {};
  const { schedule, payload } = day;

  if (!schedule.song) {
    out.push({
      key: "odmev",
      game: "odmev",
      kind: payload.odmev.length ? "choose" : "missing",
      label: payload.odmev.length
        ? `Izberi pesem (${payload.odmev.length} predlogov)`
        : "Pesem manjka, predlogov ni",
    });
  } else if (!done(g["odmev"])) {
    out.push({ key: "odmev", game: "odmev", kind: "check", label: "Preveri razporejeno pesem" });
  }

  if (payload.quote && !schedule.quote && !done(g["quote"])) {
    out.push({ key: "quote", game: "quote", kind: "approve", label: "Potrdi misel dneva" });
  }

  for (const game of SCHEDULE_GAMES) {
    if (!schedule.games[game]) {
      out.push({ key: game, game, kind: "missing", label: `${GAME_LABEL[game]}: ni razporejeno` });
    } else if (!done(g[game])) {
      out.push({ key: game, game, kind: "check", label: `${GAME_LABEL[game]}: preveri` });
    }
  }

  const tasks = day.review.tasks ?? {};
  for (const t of payload.manual_tasks) {
    const k = taskKey(t);
    if (!done(tasks[k]))
      out.push({ key: `task:${k}`, game: t.game.toLowerCase(), kind: "task", label: t.reason });
  }
  return out;
}

/* ------------------------------ uvoz ------------------------------ */

export type ImportItem = { date: string; payload: QueuePayload };
export type ImportParse = { items: ImportItem[]; errors: string[] };

/** Sprejme [{puzzle_date|date, payload}], {days:[…]} ali {"2026-12-21": payload}. */
export function parseImport(raw: unknown): ImportParse {
  const errors: string[] = [];
  let list: Array<{ date: unknown; payload: unknown }> = [];
  const src =
    raw &&
    typeof raw === "object" &&
    !Array.isArray(raw) &&
    Array.isArray((raw as { days?: unknown }).days)
      ? (raw as { days: unknown[] }).days
      : raw;
  if (Array.isArray(src)) {
    list = src.map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return { date: o["puzzle_date"] ?? o["date"], payload: o["payload"] };
    });
  } else if (src && typeof src === "object") {
    list = Object.entries(src as Record<string, unknown>).map(([date, payload]) => ({
      date,
      payload,
    }));
  } else {
    return { items: [], errors: ["Pričakujem JSON seznam dni ali objekt po datumih."] };
  }
  const items: ImportItem[] = [];
  const seen = new Set<string>();
  for (const r of list) {
    const date = typeof r.date === "string" ? r.date : "";
    const real =
      DATE_RE.test(date) &&
      !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
      new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
    if (!real) {
      errors.push(`Neveljaven datum: ${String(r.date)}`);
      continue;
    }
    if (seen.has(date)) {
      errors.push(`${date}: datum je v uvozu dvakrat`);
      continue;
    }
    const p = payloadSchema.safeParse(r.payload ?? {});
    if (!p.success) {
      errors.push(
        `${date}: ${p.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`,
      );
      continue;
    }
    seen.add(date);
    items.push({ date, payload: p.data });
  }
  return { items, errors };
}

/** Stabilen zapis za primerjavo, ali se je vsebina uvoza spremenila. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}
