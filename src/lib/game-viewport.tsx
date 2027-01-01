import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * Podatki o igralnem okviru: kam portalirati spodnjo akcijsko vrstico in
 * koliko prostora (px) ima igralna površina med fiksno glavo in nogo.
 */
export type GameViewport = {
  footer: HTMLElement | null;
  /** Razpoložljiva višina drsnega območja. 0 = še ni izmerjeno. */
  height: number;
  /** Razpoložljiva širina drsnega območja. 0 = še ni izmerjeno. */
  width: number;
  /** Nizek/položen zaslon (npr. tablica v landscape) — višina je ozko grlo. */
  short: boolean;
};

const EMPTY: GameViewport = { footer: null, height: 0, width: 0, short: false };

export const GameViewportContext = createContext<GameViewport>(EMPTY);

/**
 * Igre same renderirajo GameShell, zato so njihovi hooki NAD ponudnikom
 * konteksta. Meritve zato hranimo tudi v majhni globalni shrambi, da lahko
 * vsaka igra prilagodi velikost plošče razpoložljivemu prostoru.
 */
let current: GameViewport = EMPTY;
const listeners = new Set<() => void>();

export function setGameViewport(next: GameViewport) {
  if (
    current.footer === next.footer &&
    current.height === next.height &&
    current.width === next.width &&
    current.short === next.short
  )
    return;
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function getSnapshot() {
  return current;
}

function getServerSnapshot() {
  return EMPTY;
}

export function useGameViewport(): GameViewport {
  const ctx = useContext(GameViewportContext);
  const store = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // GameFrame poda nogo brez meritev; tudi takrat velja kontekst, ne stara globalna shramba.
  return ctx.footer || ctx.height > 0 || ctx.width > 0 ? ctx : store;
}
