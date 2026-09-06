import { createContext, useContext, type ReactNode } from "react";
import type { GameKey } from "@/lib/game-config";

export interface DayPlay {
  solved: boolean;
  gaveUp: boolean;
  totalMs: number;
  hintsUsed: number;
}

export interface GameFlow {
  date: string;
  /** Rezultati vseh iger za današnji dan (ključ = game key). */
  plays: Partial<Record<GameKey, DayPlay>>;
  /** Odpri ploščo z rešitvijo — brez merjenja, rezultat ostane zaklenjen. */
  viewSolution: () => void;
  /** Uganka iz arhiva (pretekli dan) — igra se za vajo, brez shranjevanja. */
  archiveDate?: string | null;
}

const Ctx = createContext<GameFlow>({
  date: "",
  plays: {},
  viewSolution: () => {},
  archiveDate: null,
});


export function GameFlowProvider({ value, children }: { value: GameFlow; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGameFlow(): GameFlow {
  return useContext(Ctx);
}
