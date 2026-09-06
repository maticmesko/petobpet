// Lokalna sled o rešenih ugankah iz arhiva (igra za vajo — rezultat se ne shranjuje na strežnik).

const KEY = "t5:archiveDone";
const RECENT_KEY = "t5:archiveRecent";
const CHANGE_EVENT = "top5:archive-progress-change";

type Store = Record<string, string[]>;

export interface RecentArchiveGame {
  date: string;
  gameKey: string;
  openedAt: number;
}

function read(): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

function readRecent(): RecentArchiveGame[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentArchiveGame =>
        !!item &&
        typeof item === "object" &&
        typeof (item as RecentArchiveGame).date === "string" &&
        typeof (item as RecentArchiveGame).gameKey === "string" &&
        typeof (item as RecentArchiveGame).openedAt === "number",
    );
  } catch {
    return [];
  }
}

function writeRecent(items: RecentArchiveGame[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, 15)));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* ignore */
  }
}

/** Vse lokalno rešene arhivske uganke po datumih. */
export function loadArchiveProgress(): Store {
  return read();
}

/** Rešene uganke izbranega arhivskega dneva. */
export function archiveDoneFor(date: string): string[] {
  return read()[date] ?? [];
}

/** Zabeleži, da je igralec uganko iz arhiva rešil. */
export function markArchiveDone(date: string, gameKey: string) {
  if (typeof window === "undefined") return;
  const store = read();
  const list = new Set(store[date] ?? []);
  list.add(gameKey);
  store[date] = [...list];
  write(store);
  writeRecent(readRecent().filter((item) => item.date !== date || item.gameKey !== gameKey));
}

/** Zabeleži odprto preteklo igro; nazadnje igrane ostanejo na vrhu. */
export function markArchiveStarted(date: string, gameKey: string) {
  if (typeof window === "undefined") return;
  if ((read()[date] ?? []).includes(gameKey)) return;
  const rest = readRecent().filter((item) => item.date !== date || item.gameKey !== gameKey);
  writeRecent([{ date, gameKey, openedAt: Date.now() }, ...rest]);
}

/** Zadnjih 15 začetih, a še nerešenih preteklih iger. */
export function loadRecentArchiveGames(): RecentArchiveGame[] {
  const done = read();
  return readRecent()
    .filter((item) => !(done[item.date] ?? []).includes(item.gameKey))
    .slice(0, 15);
}

export function subscribeArchiveProgress(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
