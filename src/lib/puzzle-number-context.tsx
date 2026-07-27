import { createContext, useContext, type ReactNode } from "react";
import type { GameType } from "@/lib/puzzle-number";

export type PuzzleNumbers = Partial<Record<GameType, number>>;

interface Ctx {
  numbers: PuzzleNumbers;
  gameKey?: string;
}

const PuzzleNumberContext = createContext<Ctx>({ numbers: {} });

export function PuzzleNumberProvider({
  numbers,
  gameKey,
  children,
}: {
  numbers: PuzzleNumbers;
  gameKey?: string;
  children: ReactNode;
}) {
  return (
    <PuzzleNumberContext.Provider value={{ numbers, gameKey }}>
      {children}
    </PuzzleNumberContext.Provider>
  );
}

export function useCurrentPuzzleNumber(fallbackGame?: string): number | undefined {
  const { numbers, gameKey } = useContext(PuzzleNumberContext);
  const g = (fallbackGame ?? gameKey) as GameType | undefined;
  if (!g) return undefined;
  return numbers[g];
}
