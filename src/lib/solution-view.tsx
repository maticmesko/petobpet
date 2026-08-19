import { createContext, useContext, type ReactNode } from "react";

/**
 * Ogled rešitve: uganka je že zaključena, rezultat je trajno zaklenjen.
 * V tem načinu se plošča odpre z izpolnjeno rešitvijo — brez merjenja časa,
 * brez namigov in brez novega shranjevanja rezultata.
 */
const Ctx = createContext(false);

export function SolutionViewProvider({
  value,
  children,
}: {
  value: boolean;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSolutionView(): boolean {
  return useContext(Ctx);
}
