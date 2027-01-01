import type { ReactNode } from "react";
import { LockGlyph } from "@/components/brand/LockGlyph";

const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];

/** »25. sep« — v ploščici se izpiše z velikimi črkami kot nadnaslov. */
export function tileDate(date: string): string {
  return `${Number(date.slice(8))}. ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

/** Vodoravni trak ploščic: enaki robovi in zaskok kot povsod, brez vidnega drsnika. */
export const TILE_ROW_CLASS =
  "t5-hscroll -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pt-4 pb-1 md:-mx-10 md:scroll-px-10 md:px-10 xl:mx-0 xl:scroll-px-0 xl:px-0";

/** Ena sama ploščica za pretekle uganke (Popotniška, zbirke, Pretekle uganke). */
export const TILE_CLASS =
  "relative flex h-[206px] w-[156px] shrink-0 snap-start flex-col rounded-[14px] p-3 transition-opacity active:opacity-80";

export function TileBody({
  color,
  label,
  icon,
  kicker,
  title,
  note,
  locked,
  complete,
}: {
  color: string;
  label: ReactNode;
  icon: ReactNode;
  kicker: ReactNode;
  title: ReactNode;
  note?: ReactNode;
  locked?: boolean;
  complete?: boolean;
}) {
  return (
    <>
      <div className="flex items-center gap-1.5 pr-6">
        <span className="size-2 shrink-0 rounded-[2px]" style={{ background: `var(--${color})` }} />
        <span className="truncate text-[12px] font-bold">{label}</span>
      </div>
      {complete ? (
        <span
          aria-label="Rešeno"
          className="absolute top-2.5 right-2.5 grid size-[22px] place-items-center rounded-full bg-foreground text-[12px] font-bold text-background"
        >
          ✓
        </span>
      ) : (
        locked && <LockGlyph className="absolute top-3 right-3" />
      )}
      <div className="grid flex-1 place-items-center">{icon}</div>
      <p className="eyebrow text-muted-foreground">{kicker}</p>
      <h3 className="mt-0.5 line-clamp-2 font-serif text-[17px] font-bold leading-[1.15]">
        {title}
      </h3>
      {note && <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">{note}</p>}
    </>
  );
}
