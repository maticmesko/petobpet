import { createContext, useContext } from "react";

/**
 * Stanje namiga delimo iz GameShell navzdol, da lahko gumb NAMIG živi
 * v spodnji akcijski vrstici poleg glavnega gumba (Potrdi ipd.).
 */
export type HintApi = {
  /** Igra ponuja namige (Odmev jih npr. nima). */
  available: boolean;
  cooling: boolean;
  remaining: number;
  trigger: () => void;
  /** Akcijska vrstica sporoči, da gumb prikazuje sama. */
  claim: (v: boolean) => void;
  /** Nežno opozorilo (igralec je dlje neaktiven). */
  nudge: boolean;
};

const EMPTY: HintApi = {
  available: false,
  cooling: false,
  remaining: 0,
  trigger: () => {},
  claim: () => {},
  nudge: false,
};

export const GameHintContext = createContext<HintApi>(EMPTY);

export function useHintApi() {
  return useContext(GameHintContext);
}

/** Obrobljen gumb NAMIG v minimalističnem slogu. */
export function HintButton({ api }: { api: HintApi }) {
  if (!api.available) return null;
  return (
    <button
      onClick={api.trigger}
      disabled={api.cooling}
      title={api.cooling ? `Počakaj ${api.remaining} s` : "Namig"}
      className={`h-14 md:h-16 shrink-0 rounded-[var(--r-btn)] border px-5 md:px-6 text-[14px] md:text-[15px] font-bold uppercase tracking-widest transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
        api.nudge && !api.cooling
          ? "border-foreground bg-foreground text-background"
          : "border-foreground text-foreground hover:bg-foreground hover:text-background"
      }`}
    >
      {api.cooling ? `Namig ${api.remaining} s` : "Namig"}
    </button>
  );
}
