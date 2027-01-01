import type { ReactNode } from "react";

/** Ena sama značka za vso stran: črna tabletka z velikimi črkami (NASLEDNJA, NOVO, NOVA IGRA …). */
export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-[6px] bg-foreground px-2 py-1 font-sans text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-primary-foreground ${className}`}
    >
      {children}
    </span>
  );
}
