import { Link } from "@tanstack/react-router";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { EXTRA_GAMES, type ExtraKey } from "@/lib/extra/games";

/** Pasica ob izidu nove igre. Vidna samo na dan izida. */
const LAUNCH: { key: ExtraKey; date: string } = { key: "nit", date: "2027-01-01" };

export function LaunchBanner({ today, locked }: { today: string; locked: boolean }) {
  if (today !== LAUNCH.date) return null;
  const g = EXTRA_GAMES[LAUNCH.key];
  return (
    <Link
      to={g.route as "/igra/nit"}
      className="t5-launch relative mt-6 flex items-center gap-4 overflow-hidden rounded-[16px] border-[1.5px] border-foreground p-4 active:opacity-80 md:p-5"
      style={{ background: `var(--${g.color}-soft)` }}
    >
      <span aria-hidden className="pointer-events-none absolute -right-3 -top-5 font-serif text-[88px] font-black italic leading-none opacity-[0.08]">nova</span>
      <span className="grid size-[64px] shrink-0 place-items-center rounded-[14px] bg-background/70">
        <ExtraIcon game={LAUNCH.key} size={48} />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-background" style={{ background: `var(--${g.color})` }}>Nova igra</span>
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Izšla danes</span>
        </span>
        <span className="mt-1.5 block font-serif text-[24px] font-black leading-[1.05]">{g.name} je tu.</span>
        <span className="mt-1 block text-pretty text-[14px] leading-[1.4] text-muted-foreground">{g.shortHow}{locked ? " Za naročnike." : ""}</span>
      </span>
      <span aria-hidden className="relative shrink-0 text-[22px] font-bold">›</span>
    </Link>
  );
}
