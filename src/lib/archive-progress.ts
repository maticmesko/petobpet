// Lokalna sled o rešenih ugankah iz arhiva (igra za vajo — rezultat se ne shranjuje na strežnik).

const KEY = "t5:archiveDone";

type Store = Record<string, string[]>;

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
}
