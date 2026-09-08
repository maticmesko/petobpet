import { createContext, useContext } from "react";
import { Lightbulb } from "lucide-react";

/**
 * Stanje namiga delimo iz GameShell navzdol, da lahko gumb za namig živi
 * v spodnji akcijski vrstici poleg glavnega gumba (Potrdi ipd.).
 */
export type HintApi = {
  /** Igra ponuja namige (Odmev jih npr. nima). */
  available: boolean;
  cooling: boolean;
  remaining: number;
  /** 0 = pravkar porabljen, 1 = spet na voljo (polna žarnica). */
  progress: number;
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
  progress: 1,
  trigger: () => {},
  claim: () => {},
  nudge: false,
};

export const GameHintContext = createContext<HintApi>(EMPTY);

export function useHintApi() {
  return useContext(GameHintContext);
}

/**
 * Žarnica namiga: obroba in oblika enaki ostalim gumbom v vrstici,
 * notranjost pa se med premorom postopno napolni od spodaj navzgor.
 */
export function HintIconButton({
  onClick,
  disabled,
  cooling,
  remaining,
  progress,
  nudge,
  size = "lg",
}: {
  onClick: () => void;
  disabled?: boolean;
  cooling: boolean;
  remaining: number;
  progress: number;
  nudge?: boolean;
  size?: "lg" | "sm";
}) {
  const box = size === "lg" ? "h-14 w-14 md:h-16 md:w-16" : "h-11 w-11";
  const icon = size === "lg" ? "h-7 w-7 md:h-8 md:w-8" : "h-5 w-5";
  const p = Math.min(1, Math.max(0, cooling ? progress : 1));
  return (
    <button
      onClick={onClick}
      disabled={disabled || cooling}
      aria-label={cooling ? `Namig na voljo v ${remaining} s` : "Namig"}
      title={cooling ? `Počakaj ${remaining} s` : "Namig"}
      className={`${box} relative grid shrink-0 place-items-center rounded-[var(--r-btn)] border bg-card transition-colors disabled:cursor-not-allowed ${
        nudge && !cooling
          ? "border-foreground bg-foreground text-background"
          : "border-border text-foreground"
      } ${disabled && !cooling ? "opacity-50" : ""}`}
    >
      <span className={`relative block ${icon}`}>
        <Lightbulb
          className={`absolute inset-0 h-full w-full ${cooling ? "opacity-40" : "opacity-100"}`}
          strokeWidth={1.75}
        />
        <span
          className="absolute inset-0 block"
          style={{ clipPath: `inset(${(1 - p) * 100}% 0 0 0)`, transition: "clip-path 240ms linear" }}
        >
          <Lightbulb className="h-full w-full" strokeWidth={1.75} fill="currentColor" />
        </span>
      </span>
    </button>
  );
}

/** Gumb za namig v spodnji akcijski vrstici igre. */
export function HintButton({ api, size = "lg" }: { api: HintApi; size?: "lg" | "sm" }) {
  if (!api.available) return null;
  return (
    <HintIconButton
      onClick={api.trigger}
      cooling={api.cooling}
      remaining={api.remaining}
      progress={api.progress}
      nudge={api.nudge}
      size={size}
    />
  );
}
