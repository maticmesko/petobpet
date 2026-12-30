/**
 * Sledenje aktivnim dnevom in stanje povabila k namestitvi.
 * Povabilo se pokaže šele po TRETJEM aktivnem dnevu; ob zavrnitvi 7 dni mir.
 */
const DAYS_KEY = "t5.pwa.activeDays.v1";
const DISMISS_KEY = "t5.pwa.installDismissedAt.v1";
const INSTALLED_KEY = "t5.pwa.installed.v1";

const REQUIRED_DAYS = 3;
const QUIET_DAYS = 7;

/** Preview način: ?preview-install=ios | ?preview-install=android */
export type InstallPreviewPlatform = "ios" | "android" | null;

export function getInstallPreview(): InstallPreviewPlatform {
  if (typeof window === "undefined") return null;
  const val = new URL(window.location.href).searchParams.get("preview-install");
  if (val === "ios" || val === "android") return val;
  return null;
}

export function isInstallPreview(): boolean {
  return getInstallPreview() !== null;
}

/** Igralni dan se obrne ob 5:00 po ljubljanskem času – uporabimo isti zamik. */
function gameDayKey(now = new Date()): string {
  const lj = new Date(now.getTime() + 2 * 60 * 60 * 1000); // UTC+2
  lj.setUTCHours(lj.getUTCHours() - 5);
  return lj.toISOString().slice(0, 10);
}

function readDays(): string[] {
  try {
    const raw = localStorage.getItem(DAYS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed.filter((d) => typeof d === "string") as string[]) : [];
  } catch {
    return [];
  }
}

/** Zabeleži današnji obisk kot aktiven dan. Vrne skupno število aktivnih dni. */
export function recordActiveDay(): number {
  if (typeof localStorage === "undefined") return 0;
  const today = gameDayKey();
  const days = readDays();
  if (!days.includes(today)) {
    days.push(today);
    try {
      localStorage.setItem(DAYS_KEY, JSON.stringify(days.slice(-30)));
    } catch {
      /* ignore */
    }
  }
  return days.length;
}

export function activeDayCount(): number {
  if (typeof localStorage === "undefined") return 0;
  return readDays().length;
}

export function markInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function dismissInstall() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true || nav.standalone === true
  );
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Ali smemo prikazati povabilo k namestitvi? */
export function canShowInstallPrompt(): boolean {
  if (typeof localStorage === "undefined") return false;
  if (isStandalone()) return false;
  if (localStorage.getItem(INSTALLED_KEY) === "1") return false;
  const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  if (dismissed && Date.now() - dismissed < QUIET_DAYS * 24 * 60 * 60 * 1000) return false;
  return activeDayCount() >= REQUIRED_DAYS;
}
