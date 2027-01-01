import { createContext, useContext, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const HINT_COOLDOWN_MS = 5_000;

/** Enoten videz vseh spodnjih gumbov v igrah. */
export const ACTION_BTN =
  "h-12 rounded-[var(--r-btn)] font-sans leading-tight whitespace-normal min-w-0 border-[1.5px] border-foreground px-2 text-[15px] font-bold shadow-none disabled:border-border disabled:text-muted-foreground disabled:opacity-40";
export const ACTION_BTN_OUTLINE = `${ACTION_BTN} bg-transparent`;

/** GameShell deli stanje namiga, da gumb lahko stoji med spodnjimi gumbi igre. */
export const ShellHintContext = createContext<{ use: () => void; since: number } | null>(null);

/**
 * Gumb Namig: po uporabi se 5 s polni z barvo igre (val s svetlim robom),
 * ob koncu rahlo poskoči in zasveti. Brez odštevanja s številkami.
 */
export function HintButton({
  onUse,
  since: controlledSince,
  disabled,
  pulse,
  label = "Namig",
  className,
}: {
  onUse: () => void;
  /** Čas zadnje uporabe; če ga ne podaš, gumb sam vodi premor. */
  since?: number;
  disabled?: boolean;
  pulse?: boolean;
  label?: string;
  className?: string;
}) {
  const [own, setOwn] = useState(0);
  const since = controlledSince ?? own;
  const [, force] = useState(0);
  const cooling = since > 0 && Date.now() - since < HINT_COOLDOWN_MS;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!cooling) return;
    const left = HINT_COOLDOWN_MS - (Date.now() - since);
    const t = setTimeout(
      () => {
        force((n) => n + 1);
        setReady(true);
        setTimeout(() => setReady(false), 700);
      },
      Math.max(0, left),
    );
    return () => clearTimeout(t);
  }, [since, cooling]);

  return (
    <Button
      variant="outline"
      size="xl"
      onClick={() => {
        if (cooling || disabled) return;
        onUse();
        if (controlledSince === undefined) setOwn(Date.now());
      }}
      disabled={disabled || cooling}
      aria-label={cooling ? `${label} se polni` : label}
      className={cn(
        ACTION_BTN_OUTLINE,
        "relative overflow-hidden disabled:cursor-not-allowed",
        cooling && "disabled:border-foreground disabled:text-foreground disabled:opacity-100",
        ready && "t5-hint-ready",
        pulse && !cooling && "underline underline-offset-4",
        className,
      )}
    >
      {cooling && (
        <span
          key={since}
          aria-hidden
          className="t5-hint-wave pointer-events-none absolute inset-0"
          style={{
            animationDuration: `${HINT_COOLDOWN_MS}ms`,
            animationDelay: `-${Math.min(HINT_COOLDOWN_MS, Date.now() - since)}ms`,
          }}
        >
          <span
            className="t5-hint-edge"
            style={{ animationDuration: "inherit", animationDelay: "inherit" }}
          />
        </span>
      )}
      <span
        className={cn("relative transition-[filter,opacity] duration-300", cooling && "opacity-60")}
      >
        {label}
      </span>
    </Button>
  );
}

/** Namig iz GameShell — postavi ga med spodnje gumbe igre. */
export function ShellHint({ disabled, className }: { disabled?: boolean; className?: string }) {
  const ctx = useContext(ShellHintContext);
  if (!ctx) return null;
  return <HintButton onUse={ctx.use} since={ctx.since} disabled={disabled} className={className} />;
}
