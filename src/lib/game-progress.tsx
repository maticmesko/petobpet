/**
 * Shranjevanje nedokončanega napredka igre v localStorage.
 *
 * Napredek je vezan na (igra, datum izdaje). Ob prehodu na novo izdajo (5.00)
 * se stari zapisi počistijo, zato napredek živi natanko do naslednje uganke.
 * Shranjujemo samo, kadar igra še ni oddana (ne velja za vajo/ponovno igranje).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { getOrCreatePlayer } from "@/lib/player";

const PREFIX = "top5-progress:";

interface ProgressCtx {
  gameKey: string;
  date: string;
  enabled: boolean;
}

const Ctx = createContext<ProgressCtx | null>(null);

export function GameProgressProvider({
  value,
  children,
}: {
  value: ProgressCtx;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function storageKey(gameKey: string, date: string) {
  return `${PREFIX}${gameKey}:${date}`;
}

/** Počisti napredek vseh prejšnjih izdaj (ostane samo današnji dan). */
export function pruneOldProgress(date: string) {
  if (typeof window === "undefined") return;
  try {
    const del: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      if (!k.endsWith(`:${date}`)) del.push(k);
    }
    del.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export interface GameProgress<T> {
  enabled: boolean;
  /** Shranjeno stanje ob vstopu v igro (prebrano enkrat). */
  initial: T | null;
  save: (data: T) => void;
  saveRaw: (json: string) => void;
  clear: () => void;
}

export function useGameProgress<T>(): GameProgress<T> {
  const ctx = useContext(Ctx);
  const enabled = !!ctx?.enabled;

  const initial = useMemo<T | null>(() => {
    if (!ctx || !enabled || typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(storageKey(ctx.gameKey, ctx.date));
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ctx?.gameKey, ctx?.date]);

  const saveRaw = useCallback(
    (json: string) => {
      if (!ctx || !enabled || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(storageKey(ctx.gameKey, ctx.date), json);
      } catch {
        // ignore
      }
    },
    [ctx, enabled],
  );

  const save = useCallback((data: T) => saveRaw(JSON.stringify(data)), [saveRaw]);

  const clear = useCallback(() => {
    if (!ctx || typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(storageKey(ctx.gameKey, ctx.date));
    } catch {
      // ignore
    }
  }, [ctx]);

  return { enabled, initial, save, saveRaw, clear };
}

/**
 * Samodejno shrani posnetek stanja ob vsaki spremembi in periodično,
 * da se ohrani tudi izmerjeni aktivni čas.
 */
export function useProgressAutosave<T extends object>(
  prog: GameProgress<T & { elapsedMs?: number }>,
  snapshot: T | null,
  elapsed?: () => number,
) {
  const json = snapshot === null ? null : JSON.stringify(snapshot);
  const ref = useRef({ prog, snapshot, elapsed });
  ref.current = { prog, snapshot, elapsed };

  const write = useCallback(() => {
    const { prog: p, snapshot: s, elapsed: e } = ref.current;
    if (!s) return;
    p.saveRaw(JSON.stringify(e ? { ...s, elapsedMs: e() } : s));
  }, []);

  useEffect(() => {
    if (json === null) return;
    write();
  }, [json, write]);

  useEffect(() => {
    if (json === null) return;
    const t = setInterval(write, 5000);
    const onHide = () => {
      if (document.visibilityState === "hidden") write();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onHide);
      write();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json === null, write]);
}


/* ------------------------------------------------------------------ */
/* Premešanje, ki je unikatno za vsakega igralca, a stabilno v času.   */
/* ------------------------------------------------------------------ */

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Seme, vezano na igralca in uganko — vsak igralec dobi svojo razporeditev. */
export function playerSeed(salt: string): number {
  let id = "anon";
  try {
    id = getOrCreatePlayer().id || "anon";
  } catch {
    // ignore
  }
  return hashString(`${id}|${salt}`) || 1;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates s determinističnim generatorjem. */
export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const a = [...arr];
  const rnd = mulberry32(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
