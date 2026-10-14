import { Link } from "@tanstack/react-router";
import { SectionHeader } from "@/components/SectionHeader";

type Item = { name: string; meta: string; color: string; to: string; params?: Record<string, string> };

const G: Record<string, Item> = {
  povezave: { name: "Povezave", meta: "Štiri skupine besed", color: "povezave", to: "/igra/$game", params: { game: "povezave" } },
  casovnica: { name: "Časovnica", meta: "Dogodki po vrsti", color: "casovnica", to: "/igra/$game", params: { game: "casovnica" } },
  vijuga: { name: "Vijuga", meta: "Besede v mreži", color: "vijuga", to: "/igra/$game", params: { game: "vijuga" } },
  odmev: { name: "Odmev", meta: "Prepoznaj pesem", color: "odmev", to: "/igra/$game", params: { game: "odmev" } },
  planinka: { name: "Planinka", meta: "Pot na vrh", color: "planinka", to: "/igra/$game", params: { game: "planinka" } },
  flux: { name: "Preklop", meta: "Od besede do besede", color: "flux", to: "/igra/$game", params: { game: "flux" } },
  kraljice: { name: "Kraljice", meta: "6 × 6 · ~4 min", color: "kraljice", to: "/igra/kraljice" },
  puscice: { name: "Puščice", meta: "18 × 18 · ~8 min", color: "puscice", to: "/igra/puscice" },
  sudoku: { name: "Sudoku", meta: "6 × 6 ali 9 × 9", color: "sudoku", to: "/igra/sudoku" },
  mini: { name: "Mini križanka", meta: "5 × 5 · ~3 min", color: "mini", to: "/igra/krizanka/$variant", params: { variant: "mini" } },
  midi: { name: "Midi križanka", meta: "7 × 7 · ~8 min", color: "midi", to: "/igra/krizanka/$variant", params: { variant: "midi" } },
  skandi: { name: "Skandinavka", meta: "13 × 13 · vikend", color: "skandi", to: "/igra/krizanka/$variant", params: { variant: "skandi" } },
};

const SHELVES: { title: string; aside: string; keys: string[] }[] = [
  { title: "Za jutranjo kavo", aside: "Do 5 minut", keys: ["povezave", "casovnica", "mini", "kraljice", "odmev"] },
  { title: "Logika in števila", aside: "Brez besed", keys: ["sudoku", "kraljice", "puscice", "planinka"] },
  { title: "Besedne igre", aside: "Za ljubitelje jezika", keys: ["povezave", "vijuga", "flux", "mini", "midi", "skandi"] },
  { title: "Za dolg vikend", aside: "Večji izzivi", keys: ["skandi", "puscice", "sudoku", "midi"] },
  { title: "Splošna razgledanost", aside: "Zgodovina, glasba, svet", keys: ["casovnica", "odmev", "planinka"] },
];

export function HomeShelves() {
  return (
    <div>
      {SHELVES.map((s) => (
        <section key={s.title}>
          <SectionHeader className="mt-12" title={s.title} aside={s.aside} />
          <div className="-mx-4 mt-3 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {s.keys.map((k) => {
              const g = G[k];
              return (
                <Link
                  key={k}
                  to={g.to as never}
                  params={g.params as never}
                  className="w-[148px] shrink-0 snap-start rounded-[14px] p-3.5 active:opacity-70"
                  style={{ backgroundColor: `var(--${g.color}-soft)` }}
                >
                  <span aria-hidden className="block h-[3px] w-8 rounded-[2px]" style={{ backgroundColor: `var(--${g.color})` }} />
                  <span className="mt-3 block font-serif text-[18px] font-black leading-[1.1]">{g.name}</span>
                  <span className="mt-1 block text-[12px] leading-[1.3] text-muted-foreground">{g.meta}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
