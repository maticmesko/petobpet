import type { ExtraKey } from "@/lib/extra/games";
import { formatDayMonthGenitive } from "@/lib/time";

/** »v petek, 8. januarja« */
const dayLabel = (date: string) =>
  `v ${new Intl.DateTimeFormat("sl-SI", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}, ${formatDayMonthGenitive(date)}`;

/**
 * Zaklenjena kartica igre, ki še ni izšla. Ime ostane skrivnost do njenega
 * petka: pokažemo le barvo, namig in datum. Ni povezava.
 */
export function UpcomingGameCard({
  game,
  date,
  teaser,
}: {
  game: ExtraKey;
  date: string;
  teaser: string;
}) {
  const when = dayLabel(date);
  return (
    <div
      role="group"
      aria-label={`Nova igra, prihaja ${when}. Namig: ${teaser}`}
      className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4"
      style={{ backgroundColor: `var(--${game}-soft)` }}
    >
      <span
        aria-hidden
        className="h-[52px] self-center rounded-[2px]"
        style={{ backgroundColor: `var(--${game})` }}
      />
      <span
        aria-hidden
        className="flex h-11 w-11 items-center justify-center rounded-[10px] border-2 border-dashed font-serif text-[24px] font-black leading-none"
        style={{ borderColor: `var(--${game})`, color: `var(--${game})` }}
      >
        ?
      </span>
      <div className="min-w-0">
        <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">Nova igra</h3>
        <p className="mt-1 line-clamp-2 text-[13px] italic leading-[1.28] text-muted-foreground md:text-sm">
          »{teaser}«
        </p>
        <p className="mt-1 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {when}
        </p>
      </div>
      <span aria-hidden className="flex w-4 flex-col items-center self-center">
        <span className="h-[6px] w-[8px] rounded-t-[6px] border-2 border-b-0 border-muted-foreground" />
        <span className="h-[10px] w-[14px] rounded-[3px] bg-muted-foreground" />
      </span>
    </div>
  );
}
