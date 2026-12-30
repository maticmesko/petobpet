import { useMemo } from "react";

type Row = {
  puzzle_date: string;
  povezave_event_id: string | null;
  casovnica_event_id: string | null;
  vijuga_event_id: string | null;
  planinka_event_id: string | null;
  flux_board_id?: string | null;
  quote_id?: string | null;
  has_odmev?: boolean;
  has_mini?: boolean;
  has_midi?: boolean;
  has_skandi?: boolean;
};

const MONTHS = [
  "Januar",
  "Februar",
  "Marec",
  "April",
  "Maj",
  "Junij",
  "Julij",
  "Avgust",
  "September",
  "Oktober",
  "November",
  "December",
];
const WEEKDAYS = ["Pon", "Tor", "Sre", "Čet", "Pet", "Sob", "Ned"];

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function parseISO(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Return Monday of the week containing `d`. */
function mondayOf(d: Date) {
  const nd = new Date(d);
  const dow = (nd.getDay() + 6) % 7; // 0 = Monday
  nd.setDate(nd.getDate() - dow);
  return nd;
}

export interface CalendarGridProps {
  cursor: string; // date within the currently shown month (YYYY-MM-DD)
  today: string;
  selected: string;
  rows: Row[];
  onSelect: (date: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export function CalendarGrid({
  cursor,
  today,
  selected,
  rows,
  onSelect,
  onPrevMonth,
  onNextMonth,
}: CalendarGridProps) {
  const cur = parseISO(cursor);
  const year = cur.getFullYear();
  const month = cur.getMonth();

  const map = useMemo(() => {
    const m = new Map<string, Row>();
    for (const r of rows) m.set(r.puzzle_date, r);
    return m;
  }, [rows]);

  const days = useMemo(() => {
    const start = mondayOf(new Date(year, month, 1));
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [year, month]);

  return (
    <div className="rounded-2xl bg-card border border-border p-3">
      <div className="flex items-center justify-between px-1 pb-2">
        <button
          onClick={onPrevMonth}
          className="rounded-full border border-border px-2 py-1 text-xs font-bold hover:bg-muted"
        >
          ←
        </button>
        <div className="text-sm font-extrabold">
          {MONTHS[month]} {year}
        </div>
        <button
          onClick={onNextMonth}
          className="rounded-full border border-border px-2 py-1 text-xs font-bold hover:bg-muted"
        >
          →
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-[10px] text-center text-muted-foreground pb-1">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const iso = toISO(d);
          const inMonth = d.getMonth() === month;
          const isToday = iso === today;
          const isSelected = iso === selected;
          const row = map.get(iso);
          const hasPov = Boolean(row?.povezave_event_id);
          const hasCas = Boolean(row?.casovnica_event_id);
          const hasVij = Boolean(row?.vijuga_event_id);
          const hasPla = Boolean(row?.planinka_event_id);
          const hasOdm = Boolean(row?.has_odmev);
          const hasFlux = Boolean(row?.flux_board_id);
          const hasMini = Boolean(row?.has_mini);
          const hasMidi = Boolean(row?.has_midi);
          const hasSkandi = Boolean(row?.has_skandi);
          const complete = hasPov && hasCas && hasVij && hasPla && hasOdm;
          return (
            <button
              key={iso}
              onClick={() => onSelect(iso)}
              className={[
                "aspect-square rounded-md p-1 text-left transition",
                "flex flex-col justify-between",
                isSelected ? "ring-2 ring-primary bg-primary/10" : "hover:bg-muted",
                !inMonth ? "opacity-30" : "",
                isToday && !isSelected ? "border border-primary" : "border border-transparent",
              ].join(" ")}
            >
              <div className={`text-[11px] font-bold ${complete ? "text-emerald-600" : ""}`}>
                {d.getDate()}
              </div>
              <div className="flex items-center gap-[2px] flex-wrap">
                <Dot on={hasPov} color="bg-yellow-400" title="Povezave" />
                <Dot on={hasCas} color="bg-sky-400" title="Časovnica" />
                <Dot on={hasVij} color="bg-emerald-400" title="Vijuga" />
                <Dot on={hasPla} color="bg-orange-400" title="Planinka" />
                <Dot on={hasOdm} color="bg-purple-400" title="Odmev" />
                <Dot on={hasFlux} color="bg-slate-400" title="Preklop" />
                <Dot on={hasMini} color="bg-rose-300" title="Mini križanka" />
                <Dot on={hasMidi} color="bg-teal-300" title="Midi križanka" />
                <Dot on={hasSkandi} color="bg-indigo-300" title="Velika skandinavka" />
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-muted-foreground px-1">
        <Legend color="bg-yellow-400" label="Povezave" />
        <Legend color="bg-sky-400" label="Časovnica" />
        <Legend color="bg-emerald-400" label="Vijuga" />
        <Legend color="bg-orange-400" label="Planinka" />
        <Legend color="bg-purple-400" label="Odmev" />
        <Legend color="bg-slate-400" label="Preklop" />
        <Legend color="bg-rose-300" label="Mini" />
        <Legend color="bg-teal-300" label="Midi" />
        <Legend color="bg-indigo-300" label="Skandi" />
      </div>
    </div>
  );
}

function Dot({ on, color, title }: { on: boolean; color: string; title: string }) {
  return (
    <span
      title={title}
      className={`inline-block w-[6px] h-[6px] rounded-full ${on ? color : "bg-muted-foreground/20"}`}
    />
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-block w-[8px] h-[8px] rounded-full ${color}`} /> {label}
    </span>
  );
}
