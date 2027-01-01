import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

/**
 * Nalaganje in »ni na voljo« v isti postavitvi kot uvodni zaslon igre:
 * barvna podlaga igre, ikona, ime in opis na sredini. Ob preklopu na uvod
 * se nič ne premakne.
 */
export function GameLoading({
  name,
  shortHow,
  color,
  icon,
  state = "loading",
  message,
  action,
}: {
  name: string;
  shortHow: string;
  color: string;
  icon: ReactNode;
  state?: "loading" | "message";
  message?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <main
      className="flex min-h-[100dvh] flex-col px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.375rem,env(safe-area-inset-top))] text-foreground"
      style={{ backgroundColor: `var(--${color}-soft)` }}
      aria-busy={state === "loading" || undefined}
    >
      <div className="mx-auto flex w-full max-w-[1180px]">
        <Link to="/" className="eyebrow text-foreground">
          ← Domov
        </Link>
      </div>
      <section className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center py-8 text-center">
        {icon}
        <h1 className="mt-[18px] max-w-full font-serif text-[44px] font-black leading-[1.05]">
          {name}
        </h1>
        <p className="mt-[18px] max-w-[290px] font-serif text-xl leading-[1.3]">
          {state === "message" && message ? message : shortHow}
        </p>
        <div className="mt-7 grid w-full max-w-[260px] gap-2.5">
          {state === "loading" ? (
            <>
              <span
                role="status"
                className="grid h-12 place-items-center rounded-[var(--r-btn)] border-[1.5px] border-foreground/25 text-[15px] font-bold text-foreground/45"
              >
                Nalagam …
              </span>
              <span
                aria-hidden
                className="h-12 rounded-[var(--r-btn)] border-[1.5px] border-foreground/15"
              />
            </>
          ) : (
            (action ?? (
              <Link
                to="/"
                className="grid h-12 place-items-center rounded-[var(--r-btn)] bg-foreground text-[15px] font-bold text-background"
              >
                Na današnje uganke
              </Link>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
