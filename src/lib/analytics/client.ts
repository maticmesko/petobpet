/**
 * Prvoosebni odjemalec za analitiko Top5ob5.
 *
 * Načela:
 * - Nobenih prstnih odtisov brskalnika, nobenih IP-jev, nobene natančne lokacije.
 * - Identiteta: prijavljeni uporabnik (user_id) + obstoječi naključni ID naprave
 *   (anonymous_id iz localStorage). Ključ identitete ostane vezan na napravo,
 *   zato prijava ne ustvari druge identitete in ne podvoji obiskovalca.
 * - Seja: prva dejavnost jo začne, po 30 minutah neaktivnosti se konča.
 * - Analitični dan: 05.00 → 04.59.59 naslednjega dne (Europe/Ljubljana).
 * - Pošiljanje: paketno, z `sendBeacon` ob zapustitvi strani; ponovni poskusi so
 *   idempotentni, ker ima vsak dogodek svoj event_id.
 */
import { getPuzzleDate } from "@/lib/time";
import { canonicalGameKey, countsTowardDailyGoal } from "./catalog";
import { isAllowedEvent, MAX_BATCH_EVENTS, type EventName } from "./events";

const SESSION_KEY = "top5-analytics-session";
const FIRST_SEEN_KEY = "top5-analytics-first-seen";
const PLAYER_KEY = "top5-player";
const ADMIN_TOKEN_KEY = "top5-admin-token";
const SESSION_IDLE_MS = 30 * 60 * 1000;
const ENDPOINT = "/api/public/track";
export const APP_VERSION = "analytics-1";

export interface TrackContext {
  gameKey?: string | null;
  puzzleId?: string | null;
  puzzleNumber?: number | null;
  editionDate?: string | null;
  attemptId?: string | null;
  attemptMode?: "canonical" | "replay";
}

interface QueuedEvent extends TrackContext {
  eventId: string;
  eventName: EventName;
  occurredAtClient: string;
  pagePath: string;
  pageTitle: string;
  properties: Record<string, unknown>;
}

interface SessionState {
  sessionId: string;
  startedAt: number;
  lastActivityAt: number;
  landingPage: string;
  referrerDomain: string | null;
  utm: { source?: string; medium?: string; campaign?: string; content?: string };
  pageviews: number;
  interactions: number;
  gameStarts: number;
  gameCompletions: number;
  activeMs: number;
  maxScrollDepth: number;
  isNewVisitor: boolean;
}

let queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let installed = false;

/* ------------------------------ pomožno ------------------------------ */

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}-4${Math.random()
    .toString(16)
    .slice(
      2,
      5,
    )}-8${Math.random().toString(16).slice(2, 5)}-${Math.random().toString(16).slice(2, 14)}`;
}

function anonymousId(): string {
  try {
    const raw = window.localStorage.getItem(PLAYER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string };
      if (parsed.id) return parsed.id;
    }
  } catch {
    /* ignore */
  }
  return "";
}

let cachedUserId: string | null = null;
/** Kliči, ko je znana prijava — omogoča segmentacijo prijavljen/anonimen. */
export function setAnalyticsUserId(userId: string | null) {
  cachedUserId = userId;
}

export function environment(): "production" | "staging" | "development" {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "development";
  if (host.includes("id-preview") || host.includes("-dev.") || host.includes("lovableproject"))
    return "staging";
  return "production";
}

function isInternal(): boolean {
  try {
    if (window.localStorage.getItem(ADMIN_TOKEN_KEY)) return true;
    if (window.localStorage.getItem("top5-internal") === "1") return true;
    if (new URLSearchParams(window.location.search).get("internal") === "1") {
      window.localStorage.setItem("top5-internal", "1");
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/** Interni (admin/testni) promet — za ločevanje v analitiki. */
export function isInternalTraffic(): boolean {
  if (typeof window === "undefined") return false;
  return isInternal();
}

function deviceCategory(): string {
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w < 1200) return "tablet";
  return "desktop";
}

function viewportGroup(): string {
  const w = window.innerWidth;
  if (w < 380) return "<380";
  if (w < 480) return "380-479";
  if (w < 768) return "480-767";
  if (w < 1200) return "768-1199";
  return "1200+";
}

function operatingSystem(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Mac OS X/i.test(ua)) return "macOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux/i.test(ua)) return "Linux";
  return "other";
}

function browserFamily(): string {
  const ua = navigator.userAgent;
  if (/Edg\//i.test(ua)) return "Edge";
  if (/OPR\//i.test(ua)) return "Opera";
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Safari\//i.test(ua)) return "Safari";
  return "other";
}

/** Domena napotitelja brez poizvedbenih parametrov (brez osebnih podatkov). */
function referrerDomain(): string | null {
  try {
    if (!document.referrer) return null;
    const url = new URL(document.referrer);
    if (url.hostname === window.location.hostname) return null;
    return url.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function readUtm() {
  const p = new URLSearchParams(window.location.search);
  const pick = (k: string) => {
    const v = p.get(k);
    return v ? v.slice(0, 100) : undefined;
  };
  return {
    source: pick("utm_source"),
    medium: pick("utm_medium"),
    campaign: pick("utm_campaign"),
    content: pick("utm_content"),
  };
}

/* ------------------------------ seja ------------------------------ */

function newSession(): SessionState {
  let isNew = true;
  try {
    isNew = !window.localStorage.getItem(FIRST_SEEN_KEY);
    if (isNew) window.localStorage.setItem(FIRST_SEEN_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
  return {
    sessionId: uuid(),
    startedAt: Date.now(),
    lastActivityAt: Date.now(),
    landingPage: window.location.pathname,
    referrerDomain: referrerDomain(),
    utm: readUtm(),
    pageviews: 0,
    interactions: 0,
    gameStarts: 0,
    gameCompletions: 0,
    activeMs: 0,
    maxScrollDepth: 0,
    isNewVisitor: isNew,
  };
}

function loadSession(): SessionState | null {
  try {
    const raw =
      window.sessionStorage.getItem(SESSION_KEY) ?? window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionState;
    if (!parsed.sessionId) return null;
    if (Date.now() - parsed.lastActivityAt > SESSION_IDLE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(s: SessionState) {
  try {
    const raw = JSON.stringify(s);
    window.sessionStorage.setItem(SESSION_KEY, raw);
    window.localStorage.setItem(SESSION_KEY, raw);
  } catch {
    /* ignore */
  }
}

let session: SessionState | null = null;

function currentSession(): SessionState {
  if (typeof window === "undefined") throw new Error("analytics: samo v brskalniku");
  if (!session) session = loadSession();
  if (!session || Date.now() - session.lastActivityAt > SESSION_IDLE_MS) {
    session = newSession();
    saveSession(session);
    enqueue("session_started", {}, {});
  }
  session.lastActivityAt = Date.now();
  saveSession(session);
  return session;
}

export function markInteraction(count = 1) {
  if (typeof window === "undefined") return;
  const s = currentSession();
  s.interactions += count;
  saveSession(s);
}

export function markScrollDepth(depth: number) {
  if (typeof window === "undefined") return;
  const s = currentSession();
  if (depth > s.maxScrollDepth) {
    s.maxScrollDepth = depth;
    saveSession(s);
  }
}

export function sessionSnapshot() {
  if (typeof window === "undefined") return null;
  return { ...currentSession() };
}

/* ------------------------------ pošiljanje ------------------------------ */

function envelope(events: QueuedEvent[]) {
  const s = currentSession();
  return {
    sessionId: s.sessionId,
    anonymousId: anonymousId() || null,
    userId: cachedUserId,
    analyticsDate: getPuzzleDate(),
    landingPage: s.landingPage,
    referrerDomain: s.referrerDomain,
    utm: s.utm,
    environment: environment(),
    siteHost: window.location.hostname,
    appVersion: APP_VERSION,
    deviceCategory: deviceCategory(),
    operatingSystem: operatingSystem(),
    browserFamily: browserFamily(),
    viewportGroup: viewportGroup(),
    consentMode: "first_party_analytics",
    isInternal: isInternal(),
    session: {
      startedAt: new Date(s.startedAt).toISOString(),
      lastActivityAt: new Date(s.lastActivityAt).toISOString(),
      activeMs: Math.round(s.activeMs),
      pageviews: s.pageviews,
      interactions: s.interactions,
      gameStarts: s.gameStarts,
      gameCompletions: s.gameCompletions,
      maxScrollDepth: s.maxScrollDepth,
      isNewVisitor: s.isNewVisitor,
      exitPage: window.location.pathname,
    },
    events,
  };
}

function scheduleFlush(delay = 2500) {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flush();
  }, delay);
}

export async function flush(useBeacon = false): Promise<void> {
  if (typeof window === "undefined" || queue.length === 0) return;
  const batch = queue.slice(0, MAX_BATCH_EVENTS);
  queue = queue.slice(batch.length);
  const body = JSON.stringify(envelope(batch));
  try {
    if (useBeacon && "sendBeacon" in navigator) {
      const ok = navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
      if (ok) return;
    }
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    });
    if (!res.ok && res.status >= 500) queue = [...batch, ...queue];
  } catch {
    // Ponovni poskus je varen — event_id preprečuje podvojitve.
    queue = [...batch, ...queue];
  }
  if (queue.length > 0) scheduleFlush(5000);
}

/* ------------------------------ javni API ------------------------------ */

function enqueue(name: string, properties: Record<string, unknown>, ctx: TrackContext) {
  if (typeof window === "undefined") return;
  if (!isAllowedEvent(name)) {
    if (environment() !== "production") console.warn("[analytics] neznan dogodek:", name);
    return;
  }
  const canonical = canonicalGameKey(ctx.gameKey ?? null);
  queue.push({
    eventId: uuid(),
    eventName: name,
    occurredAtClient: new Date().toISOString(),
    pagePath: window.location.pathname,
    pageTitle: document.title.slice(0, 200),
    gameKey: canonical,
    puzzleId: ctx.puzzleId ?? null,
    puzzleNumber: ctx.puzzleNumber ?? null,
    editionDate: ctx.editionDate ?? null,
    attemptId: ctx.attemptId ?? null,
    attemptMode: ctx.attemptMode,
    properties: properties ?? {},
  });
  if (queue.length >= MAX_BATCH_EVENTS) void flush();
  else scheduleFlush();
}

/** Zabeleži dogodek. Neznana imena so zavrnjena (allowlist). */
export function track(
  name: EventName | string,
  properties: Record<string, unknown> = {},
  ctx: TrackContext = {},
) {
  if (typeof window === "undefined") return;
  currentSession();
  const canonical = canonicalGameKey(ctx.gameKey ?? null);
  const props = { ...properties };
  if (canonical) props["is_daily"] = countsTowardDailyGoal(canonical);
  enqueue(name, props, { ...ctx, gameKey: canonical });
}

/** Doda aktivni čas seje (samo ko je zavihek viden in igralec dejaven). */
export function addActiveTime(ms: number) {
  if (typeof window === "undefined" || ms <= 0) return;
  const s = currentSession();
  s.activeMs += ms;
  saveSession(s);
}

export function noteGameStart() {
  const s = currentSession();
  s.gameStarts += 1;
  saveSession(s);
}

export function noteGameCompletion() {
  const s = currentSession();
  s.gameCompletions += 1;
  saveSession(s);
}

/** Enkratna namestitev globalnih poslušalcev. */
export function installAnalytics() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  currentSession();

  const onHide = () => {
    if (document.visibilityState === "hidden") void flush(true);
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", () => void flush(true));

  window.addEventListener("offline", () => track("offline_state_detected", { online: false }));

  window.addEventListener(
    "error",
    (e) => {
      track("frontend_error", {
        message: String(e.message ?? "").slice(0, 300),
        source: String((e as ErrorEvent).filename ?? "").slice(0, 200),
      });
    },
    { capture: true },
  );
  window.addEventListener("unhandledrejection", (e) => {
    track("frontend_error", {
      message: String((e as PromiseRejectionEvent).reason ?? "").slice(0, 300),
      kind: "unhandledrejection",
    });
  });
}
