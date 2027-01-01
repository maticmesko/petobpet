import type { ReactNode } from "react";
import { LockGlyph } from "@/components/brand/LockGlyph";

/** Skupna oblika vrstice igre: pastelna podlaga, barvna črta, ikona v okvirju, serifno ime. */
export const GAME_ROW_CLASS =
  "group grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 transition-opacity active:opacity-70";

export function GameRowBody({
  color,
  icon,
  title,
  badge,
  subline,
  right,
}: {
  color: string;
  icon: ReactNode;
  title: ReactNode;
  badge?: ReactNode;
  subline?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <>
      <span
        aria-hidden
        className="h-[52px] self-center rounded-[2px]"
        style={{ backgroundColor: `var(--${color})` }}
      />
      {icon}
      <div className="min-w-0">
        <h3 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-serif text-[20px] font-black leading-[1.05]">
          <span className="min-w-0 truncate">{title}</span>
          {badge}
        </h3>
        {subline}
      </div>
      <span className="flex min-w-4 shrink-0 items-center justify-center self-center">{right}</span>
    </>
  );
}

/** Podnaslov vrstice: do dve vrstici, brez odrezanih tropičij v prvi vrstici. */
export function GameRowSubline({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={`mt-1 line-clamp-2 text-[13px] leading-[1.28] text-muted-foreground md:text-sm ${className}`}
    >
      {children}
    </p>
  );
}

/** Desni del vrstice: točke, ključavnica ali puščica. */
export function GameRowEnd({ score, locked }: { score?: number | null; locked?: boolean }) {
  if (typeof score === "number")
    return (
      <span className="text-sm font-bold tabular-nums text-foreground" aria-label={`${score} točk`}>
        {score}
      </span>
    );
  if (locked) return <LockGlyph />;
  return (
    <span aria-hidden className="text-[30px] font-bold leading-none text-muted-foreground">
      ›
    </span>
  );
}

/**
 * Mreža vrstic na širokem zaslonu: tri stolpce le, ko se izide brez luknje,
 * sicer dva, zadnja osamljena vrstica pa čez celo širino.
 */
export function rowGridClass(count: number): string {
  if (count > 0 && count % 3 === 0) return "grid gap-2.5 xl:grid-cols-3";
  return "grid gap-2.5 xl:grid-cols-2 xl:[&>*:last-child:nth-child(odd)]:col-span-2";
}
