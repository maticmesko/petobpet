/**
 * Kdaj in kateri opomnik — čista logika brez baze, da jo lahko testiramo.
 *
 * Pravila (dogovor z urednikom):
 * - Nič, če je igralec danes že igral. Največ 2 obvestili na dan (e-pošta 1).
 * - Dnevni opomnik ob igralčevi običajni uri (naučeno iz iger), vsak dan za
 *   nekaj minut drugače; igralec lahko uro nastavi sam.
 * - Večerni opomnik za niz ob 20.00, le pri nizu 3+ dni.
 * - Na dan nove igre ali vikend skandinavke dnevni opomnik zamenja novica.
 * - Po odsotnosti 3, 7 in 21 dni po en opomnik, potem tišina.
 * - Ponoči nič: najzgodneje 7.30, najpozneje 21.30.
 */

export type NotifyKind = "daily" | "streak" | "news" | "winback";

export interface NotifyPrefs {
  daily: boolean;
  streak: boolean;
  news: boolean;
  winback: boolean;
  /** Ročno izbrana ura v minutah od polnoči (npr. 480 = 8.00); null = samodejno. */
  time?: number | null;
}

export const DEFAULT_PREFS: NotifyPrefs = {
  daily: true,
  streak: true,
  news: true,
  winback: true,
  time: null,
};

export function normalizePrefs(raw: unknown): NotifyPrefs {
  const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const bool = (k: keyof NotifyPrefs) =>
    typeof p[k] === "boolean" ? (p[k] as boolean) : (DEFAULT_PREFS[k] as boolean);
  const t = typeof p.time === "number" && Number.isFinite(p.time) ? Math.round(p.time) : null;
  return {
    daily: bool("daily"),
    streak: bool("streak"),
    news: bool("news"),
    winback: bool("winback"),
    time: t !== null && t >= EARLIEST && t <= LATEST ? t : null,
  };
}

export type NewsInfo =
  | { type: "release"; gameKey: string; gameName: string; teaser: string; route: string }
  | { type: "skandi" };

/** Najzgodnejša in najpoznejša minuta dnevnega opomnika. */
export const EARLIEST = 7 * 60 + 30;
export const LATEST = 21 * 60;
/** Večerni opomnik za niz. */
export const STREAK_AT = 20 * 60;
/** Koliko minut po predvideni uri še pošljemo (cron teče vsakih 15 min). */
export const CATCH_UP = 75;
/** Privzeta ura, dokler se ne naučimo igralčeve. */
export const DEFAULT_MINUTE = 8 * 60;
/** Največji zamik v vsako smer, da opomnik ne pride vsak dan ob isti minuti. */
export const JITTER = 20;
export const WINBACK_DAYS = [3, 7, 21] as const;
export const SILENCE_AFTER = 21;
/** Med dvema opomnikoma vsaj toliko minut. */
export const MIN_GAP = 180;

/** Deterministična zgoščena vrednost (FNV-1a) — isti vhod, isti izid. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Končno mešanje (murmur3 fmix32): brez njega je h % 2 le parnost znakov.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Zamik za igralca in dan v območju [-JITTER, +JITTER]. */
export function dailyJitter(playerId: string, day: string): number {
  return (hash32(`${playerId}|${day}|jitter`) % (2 * JITTER + 1)) - JITTER;
}

/**
 * Minuta dneva iger: dan se začne ob 5.00, zato igro ob 1.30 štejemo kot 25.30
 * prejšnjega dne (1530), ne kot zgodnje jutro.
 */
export function gameDayMinute(localMinute: number): number {
  return localMinute < 300 ? localMinute + 1440 : localMinute;
}

/** Običajna ura igranja: mediana prvih iger po dnevih. */
export function typicalMinute(firstPlayMinutes: number[]): number {
  const xs = firstPlayMinutes.map(gameDayMinute).sort((a, b) => a - b);
  if (xs.length === 0) return DEFAULT_MINUTE;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : Math.round((xs[mid - 1] + xs[mid]) / 2);
}

export function clampMinute(m: number): number {
  return Math.min(LATEST, Math.max(EARLIEST, m));
}

/** Predvidena minuta dnevnega opomnika za danes. */
export function dailySlot(
  playerId: string,
  day: string,
  prefs: NotifyPrefs,
  firstPlayMinutes: number[],
): number {
  if (prefs.time != null) return clampMinute(prefs.time);
  return clampMinute(typicalMinute(firstPlayMinutes) + dailyJitter(playerId, day));
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

export interface SentToday {
  kind: NotifyKind | "test";
  /** Lokalna minuta pošiljanja. */
  minute: number;
}

export interface PlayerSnapshot {
  playerId: string;
  prefs: NotifyPrefs;
  playedToday: boolean;
  /** Zadnji dan z igro (YYYY-MM-DD) ali null. */
  lastPlayDay: string | null;
  /** Dan, ko se je igralec prijavil na obvestila. */
  subscribedDay: string;
  /** Trenutni niz, ki je še živ (zadnja kvalifikacija včeraj ali danes). */
  streak: number;
  /** Lokalne minute prve igre po dnevih (zadnji tedni). */
  firstPlayMinutes: number[];
  sentToday: SentToday[];
}

export interface Moment {
  /** Dan iger YYYY-MM-DD. */
  day: string;
  /** Lokalna minuta (0–1439). */
  minute: number;
  news: NewsInfo | null;
}

export interface Decision {
  kind: NotifyKind;
  reason: string;
  daysAway: number;
}

const MAIN_KINDS: ReadonlySet<string> = new Set(["daily", "news", "winback"]);

/** Odloči, ali in kaj poslati zdaj. `maxPerDay` je 2 za obvestila in 1 za e-pošto. */
export function decide(p: PlayerSnapshot, m: Moment, maxPerDay = 2): Decision | null {
  if (p.playedToday) return null;
  const sent = p.sentToday.filter((s) => s.kind !== "test");
  if (sent.length >= maxPerDay) return null;

  const lastActive =
    p.lastPlayDay && p.lastPlayDay > p.subscribedDay ? p.lastPlayDay : p.subscribedDay;
  const daysAway = Math.max(0, daysBetween(lastActive, m.day));
  if (daysAway > SILENCE_AFTER) return null;

  const lastSentMinute = sent.reduce((mx, s) => Math.max(mx, s.minute), -1e9);
  const gapOk = m.minute - lastSentMinute >= MIN_GAP;

  // Večerni opomnik za niz.
  if (
    p.prefs.streak &&
    p.streak >= 3 &&
    m.minute >= STREAK_AT &&
    m.minute < STREAK_AT + CATCH_UP + 15 &&
    !sent.some((s) => s.kind === "streak") &&
    gapOk
  ) {
    return { kind: "streak", reason: `niz ${p.streak}`, daysAway };
  }

  // En glavni opomnik na dan (dnevni, novica ali po odsotnosti).
  if (sent.some((s) => MAIN_KINDS.has(s.kind) || s.kind === "streak")) return null;
  if (!gapOk) return null;
  const slot = dailySlot(p.playerId, m.day, p.prefs, p.firstPlayMinutes);
  if (m.minute < slot || m.minute >= slot + CATCH_UP) return null;

  if (daysAway >= 3) {
    if (p.prefs.winback && (WINBACK_DAYS as readonly number[]).includes(daysAway)) {
      return { kind: "winback", reason: `odsotnost ${daysAway} dni`, daysAway };
    }
    if (p.prefs.news && m.news?.type === "release") {
      return { kind: "news", reason: "nova igra", daysAway };
    }
    return null;
  }
  if (p.prefs.news && m.news) return { kind: "news", reason: m.news.type, daysAway };
  if (p.prefs.daily) return { kind: "daily", reason: `ura ${slot}`, daysAway };
  return null;
}
