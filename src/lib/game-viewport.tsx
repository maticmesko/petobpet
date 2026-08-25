import { createContext, useContext } from "react";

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
};

export const GameViewportContext = createContext<GameViewport>({
  footer: null,
  height: 0,
  width: 0,
});

export function useGameViewport() {
  return useContext(GameViewportContext);
}
