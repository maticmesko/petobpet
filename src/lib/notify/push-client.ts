/**
 * Brskalniška stran potisnih obvestil: podpora, vklop, izklop in nastavitve.
 * Stanje naročnine zrcalimo v localStorage, da ga retention logika prebere takoj.
 */
import { getOrCreatePlayer } from "@/lib/player";
import { swAllowed } from "@/lib/pwa/register-sw";
import type { NotifyPrefs } from "./schedule";
import {
  getPushPublicKey,
  removePushSubscription,
  savePushSubscription,
  updatePushPrefs,
} from "./notify.functions";

const MIRROR = "t5.push.v1";

export type PushSupport =
  | "ok"
  /** iPhone/iPad v Safariju: obvestila delujejo šele z začetnega zaslona. */
  | "needs-install"
  /** Igralec je obvestila v brskalniku zavrnil. */
  | "denied"
  | "unsupported";

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const hasApi =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIosDevice() && !isStandaloneDisplay()) return "needs-install";
  if (!hasApi || !swAllowed()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

/** Ali so obvestila na tej napravi vklopljena (po lokalnem zrcalu). */
export function pushEnabledLocally(): boolean {
  try {
    return !!localStorage.getItem(MIRROR);
  } catch {
    return false;
  }
}

function setMirror(endpoint: string | null) {
  try {
    if (endpoint) localStorage.setItem(MIRROR, endpoint);
    else localStorage.removeItem(MIRROR);
  } catch {
    /* ignore */
  }
}

function keyToBytes(b64: string): Uint8Array {
  const s = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

/** Trenutna naročnina v brskalniku (ali null). Popravi lokalno zrcalo. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "ok" && pushSupport() !== "denied") return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = (await reg?.pushManager.getSubscription()) ?? null;
    setMirror(sub?.endpoint ?? null);
    return sub;
  } catch {
    return null;
  }
}

export type EnableResult =
  { ok: true } | { ok: false; reason: "denied" | "dismissed" | "unsupported" | "error" };

/** Vpraša za dovoljenje (mora biti klic iz klika) in shrani naročnino. */
export async function enablePush(prefs?: NotifyPrefs): Promise<EnableResult> {
  const support = pushSupport();
  if (support !== "ok")
    return { ok: false, reason: support === "denied" ? "denied" : "unsupported" };
  try {
    const permission = await Notification.requestPermission();
    if (permission === "denied") return { ok: false, reason: "denied" };
    if (permission !== "granted") return { ok: false, reason: "dismissed" };
    const [{ publicKey }, reg] = await Promise.all([getPushPublicKey(), registration()]);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(publicKey) as BufferSource,
      });
    }
    const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
    await savePushSubscription({
      data: {
        playerId: getOrCreatePlayer().id,
        endpoint: json.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        prefs,
        userAgent: navigator.userAgent.slice(0, 300),
      },
    });
    setMirror(json.endpoint);
    return { ok: true };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/**
 * Enkrat na dan potrdi strežniku, da naročnina v tem brskalniku še živi
 * (popravi tudi lokalno zrcalo). Ne vpraša za dovoljenje in ne spreminja izbir.
 */
export async function syncSubscription(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  const today = new Date().toISOString().slice(0, 10);
  try {
    if (localStorage.getItem("t5.push.sync") === today) return;
  } catch {
    return;
  }
  const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  try {
    await savePushSubscription({
      data: {
        playerId: getOrCreatePlayer().id,
        endpoint: json.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        userAgent: navigator.userAgent.slice(0, 300),
      },
    });
    localStorage.setItem("t5.push.sync", today);
  } catch {
    /* naslednjič */
  }
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (sub) {
    try {
      await removePushSubscription({ data: { endpoint: sub.endpoint } });
    } catch {
      /* strežnik bo naročnino ob naslednjem pošiljanju vseeno izklopil (410) */
    }
    try {
      await sub.unsubscribe();
    } catch {
      /* ignore */
    }
  }
  setMirror(null);
}

export async function savePrefs(endpoint: string, prefs: NotifyPrefs): Promise<void> {
  await updatePushPrefs({ data: { endpoint, prefs } });
}
