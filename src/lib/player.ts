// Anonymous player identity persisted in localStorage.

const KEY = "top5-player";

export interface PlayerRecord {
  id: string;
  nickname?: string;
}

export function getOrCreatePlayer(): PlayerRecord {
  if (typeof window === "undefined") return { id: "" };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as PlayerRecord;
      if (p.id) return p;
    }
  } catch {
    // ignore
  }
  const id =
    globalThis.crypto && "randomUUID" in globalThis.crypto
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  const rec: PlayerRecord = { id };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(rec));
  } catch {
    // ignore
  }
  return rec;
}

export function setNickname(nickname: string) {
  const p = getOrCreatePlayer();
  p.nickname = nickname;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

const SETTINGS_KEY = "top5-settings";
export interface Settings {
  hideTimer: boolean;
  reducedMotion: boolean;
}

export function getSettings(): Settings {
  if (typeof window === "undefined") return { hideTimer: false, reducedMotion: false };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw)
      return { hideTimer: false, reducedMotion: false, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // ignore
  }
  return { hideTimer: false, reducedMotion: false };
}

export function saveSettings(s: Settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
