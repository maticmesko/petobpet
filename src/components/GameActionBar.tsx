import type { ReactNode } from "react";

/**
 * Sticky spodnja akcijska vrstica.
 * Ostane nad Safarijevo spodnjo vrstico dank env(safe-area-inset-bottom).
 */
export function GameActionBar({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div
      className="sticky bottom-0 z-40 mt-4 -mx-5 md:-mx-8 px-5 md:px-8 pt-2 bg-gradient-to-t from-background via-background to-background/0 backdrop-blur-[2px]"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
    >
      {hint && <div className="mb-2 text-center text-xs text-muted-foreground">{hint}</div>}
      <div className="border-t border-border pt-3">{children}</div>
    </div>
  );
}
