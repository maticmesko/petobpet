import { Link } from "@tanstack/react-router";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { Badge } from "@/components/brand/Badge";
import { EXTRA_GAMES, type ExtraKey } from "@/lib/extra/games";

/** Pasica ob izidu nove igre. Vidna samo na dan izida. */
const LAUNCH: { key: ExtraKey; date: string } = { key: "nit", date: "2027-01-01" };

export function LaunchBanner({ today, locked }: { today: string; locked: boolean }) {
  if (today !== LAUNCH.date) return null;
  const g = EXTRA_GAMES[LAUNCH.key];
  return (
    <Link
      to={g.route as "/igra/nit"}
      className="t5-launch relative mt-6 flex items-center gap-4 overflow-hidden rounded-[14px] p-4 active:opacity-80 md:p-5"
      style={{ background: `var(--${g.color}-soft)` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-4 left-0 w-[3px] rounded-r-[2px]"
        style={{ background: `var(--${g.color})` }}
      />
      <ExtraIcon game={LAUNCH.key} size={56} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <Badge>Nova igra</Badge>
          <span className="eyebrow text-muted-foreground">Izšla danes</span>
        </span>
        <span className="mt-1.5 block font-serif text-[24px] font-black leading-[1.05]">
          {g.name} je tu.
        </span>
        <span className="mt-1 block text-pretty text-[14px] leading-[1.4] text-muted-foreground">
          {g.shortHow}
          {locked ? " Za naročnike." : ""}
        </span>
      </span>
      <span
        aria-hidden
        className="shrink-0 text-[30px] font-bold leading-none text-muted-foreground"
      >
        ›
      </span>
    </Link>
  );
}
