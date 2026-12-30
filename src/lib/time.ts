// Time helpers for Top5ob5 — day rolls at 05:00 Europe/Ljubljana.

const TZ = "Europe/Ljubljana";

function partsInTZ(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt
      .formatToParts(date)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour === "24" ? "0" : parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Returns YYYY-MM-DD of the current puzzle-day (day rolls at 05:00 Ljubljana). */
export function getPuzzleDate(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  const p = partsInTZ(shifted);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Milliseconds until the next 05:00 Ljubljana release. */
export function msUntilNextRelease(now: Date = new Date()): number {
  // Compute wall-clock in Ljubljana; find the next 05:00 local.
  const p = partsInTZ(now);
  // Compute the UTC offset for Ljubljana at this instant.
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offset = local - now.getTime();
  // Target: same date at 05:00, or tomorrow if already past.
  let targetLocal: number;
  if (p.hour < 5) {
    targetLocal = Date.UTC(p.year, p.month - 1, p.day, 5, 0, 0);
  } else {
    targetLocal = Date.UTC(p.year, p.month - 1, p.day, 5, 0, 0) + 24 * 3600 * 1000;
  }
  const targetUTC = targetLocal - offset;
  return Math.max(0, targetUTC - now.getTime());
}

export function formatCountdown(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

const DAYS = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];
export const MONTHS = [
  "januar",
  "februar",
  "marec",
  "april",
  "maj",
  "junij",
  "julij",
  "avgust",
  "september",
  "oktober",
  "november",
  "december",
];

const MONTHS_GEN = [
  "januarja",
  "februarja",
  "marca",
  "aprila",
  "maja",
  "junija",
  "julija",
  "avgusta",
  "septembra",
  "oktobra",
  "novembra",
  "decembra",
];

/** e.g. "sobota, 22. avgusta" — vedno rodilnik. */
export function formatDateSlovenian(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const dow = DAYS[dt.getUTCDay()];
  return `${dow}, ${d}. ${MONTHS_GEN[m - 1]}`;
}

/** e.g. "SOBOTA, 25. JULIJA" */
export function formatDateSlovenianGenitiveUpper(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const dow = DAYS[dt.getUTCDay()];
  return `${dow}, ${d}. ${MONTHS_GEN[m - 1]}`.toUpperCase();
}

/** Puzzle sequence number since launch. */
export function puzzleNumber(dateStr: string, epoch = "2026-07-22"): number {
  const [y1, m1, d1] = dateStr.split("-").map(Number);
  const [y2, m2, d2] = epoch.split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.max(1, Math.round((a - b) / (24 * 3600 * 1000)) + 1);
}

/** e.g. "30. julija" */
export function formatDayMonthGenitive(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${d}. ${MONTHS_GEN[m - 1]}`;
}

/** e.g. "30. AVG" — kratek zapis za ozke zaslone. */
export function formatDayMonthShortUpper(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${d}. ${MONTHS_GEN[m - 1].slice(0, 3)}`.toUpperCase();
}

/** e.g. "sobota, 30. julija" */
export function formatDateGenitive(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return `${DAYS[dt.getUTCDay()]}, ${d}. ${MONTHS_GEN[m - 1]}`;
}

/** Trajanje v obliki "4 min 12 s" — za povzetke in deljenje. */
export function formatDurationWords(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m === 0) return `${sec} s`;
  return `${m} min ${sec} s`;
}
