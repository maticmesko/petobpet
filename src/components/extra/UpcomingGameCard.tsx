import type { ExtraKey } from "@/lib/extra/games";
import { formatDayMonthGenitive } from "@/lib/time";
import { GAME_ROW_CLASS, GameRowBody, GameRowSubline } from "@/components/GameRow";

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
      className={GAME_ROW_CLASS.replace(" active:opacity-70", "")}
      style={{ backgroundColor: `var(--${game}-soft)` }}
    >
      <GameRowBody
        color={game}
        icon={
          <span
            aria-hidden
            className="flex h-11 w-11 items-center justify-center rounded-[10px] border-2 border-dashed font-serif text-[24px] font-black leading-none"
            style={{ borderColor: `var(--${game})`, color: `var(--${game})` }}
          >
            ?
          </span>
        }
        title="Nova igra"
        subline={
          <>
            <GameRowSubline className="italic">»{teaser}«</GameRowSubline>
            <p className="mt-1 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              {when}
            </p>
          </>
        }
      />
    </div>
  );
}
