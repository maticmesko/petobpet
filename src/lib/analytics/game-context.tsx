/**
 * Kontekst sledenja za trenutno uganko. Omogoča, da GameShell in posamezne
 * igre pošiljajo dogodke brez sprememb v videzu.
 */
import { createContext, useContext, type ReactNode } from "react";
import { useGameTracking, type GameTrackingArgs } from "./hooks";

export type GameTracker = ReturnType<typeof useGameTracking>;

const GameTrackingContext = createContext<GameTracker | null>(null);

export function GameTrackingProvider({
  args,
  children,
}: {
  args: GameTrackingArgs;
  children: ReactNode;
}) {
  const tracker = useGameTracking(args);
  return <GameTrackingContext.Provider value={tracker}>{children}</GameTrackingContext.Provider>;
}

/** Če je sledilnik ustvarjen višje (npr. v poti igre), ga samo posreduj naprej. */
export function GameTrackingValueProvider({
  tracker,
  children,
}: {
  tracker: GameTracker;
  children: ReactNode;
}) {
  return <GameTrackingContext.Provider value={tracker}>{children}</GameTrackingContext.Provider>;
}

/** Vrne sledilnik ali null, če igra teče zunaj konteksta (npr. predogled). */
export function useGameTracker(): GameTracker | null {
  return useContext(GameTrackingContext);
}

