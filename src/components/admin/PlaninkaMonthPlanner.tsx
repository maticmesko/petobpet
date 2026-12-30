import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminPlaninkaMonth,
  adminGeneratePlaninkaMonth,
  adminUpdatePlaninkaDay,
} from "@/lib/admin.functions";
import { PEAK_CATALOG } from "@/lib/planinka-peaks";

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Mesečni planer za Planinko: generira uganke za cel mesec, nato urejaš vrh + težavnost po dnevih. */
export function PlaninkaMonthPlanner() {
  const qc = useQueryClient();
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const peaks = useMemo(() => Object.keys(PEAK_CATALOG).sort(), []);

  const days = useQuery({
    queryKey: ["planinka-month", month],
    queryFn: () => adminPlaninkaMonth({ data: { month } }),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["planinka-month"] });
    qc.invalidateQueries({ queryKey: ["ev"] });
    qc.invalidateQueries({ queryKey: ["admin-calendar"] });
    qc.invalidateQueries({ queryKey: ["admin-coverage"] });
  };

  const gen = useMutation({
    mutationFn: (overwrite: boolean) =>
      adminGeneratePlaninkaMonth({ data: { month, difficulty, overwrite } }),
    onSuccess: (r) => {
      refresh();
      alert(`Ustvarjenih: ${r.created} · preskočenih: ${r.skipped}`);
    },
    onError: (e: Error) => alert(e.message),
  });

  const update = useMutation({
    mutationFn: (v: { eventId: string; peak?: string; difficulty?: number }) =>
      adminUpdatePlaninkaDay({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => alert(e.message),
  });

  const rows = days.data ?? [];
  const missing = rows.filter((r) => !r.eventId).length;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div>
        <div className="text-sm font-bold">⛰️ Planinka — mesečni planer</div>
        <p className="text-xs text-muted-foreground">
          Ustvari uganko za vsak dan meseca, nato pri posameznem dnevu spremeniš ime vrha in
          težavnost. Mreža in markacije se generirajo iz datuma in težavnosti.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">
          <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">Mesec</div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value || month)}
            className="rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="text-xs">
          <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">
            Težavnost
          </div>
          <select
            value={difficulty ?? ""}
            onChange={(e) => setDifficulty(e.target.value ? Number(e.target.value) : null)}
            className="rounded border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="">Mešano (po dnevu tedna)</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => gen.mutate(false)}
          disabled={gen.isPending}
          className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
        >
          {gen.isPending ? "Generiram…" : `Generiraj manjkajoče (${missing})`}
        </button>
        <button
          onClick={() => {
            if (confirm("Prepišem VSE dneve tega meseca z novimi ugankami?")) gen.mutate(true);
          }}
          disabled={gen.isPending}
          className="rounded-full border border-border px-4 py-2 text-xs font-bold disabled:opacity-40"
        >
          Prepiši cel mesec
        </button>
      </div>

      <div className="max-h-[45vh] overflow-y-auto">
        <ul className="divide-y divide-border text-sm">
          {rows.map((r) => (
            <li key={r.date} className="flex flex-wrap items-center gap-2 py-2">
              <span className="w-24 shrink-0 tabular-nums text-xs font-bold">{r.date}</span>
              {r.eventId ? (
                <>
                  <input
                    list="planinka-planner-peaks"
                    defaultValue={r.peak ?? ""}
                    key={`${r.eventId}-${r.peak ?? ""}`}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== (r.peak ?? ""))
                        update.mutate({ eventId: r.eventId!, peak: v });
                    }}
                    className="min-w-32 flex-1 rounded border border-border bg-background px-2 py-1 text-sm"
                  />
                  <select
                    value={r.difficulty ?? 3}
                    onChange={(e) =>
                      update.mutate({ eventId: r.eventId!, difficulty: Number(e.target.value) })
                    }
                    className="rounded border border-border bg-background px-2 py-1 text-sm"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        Težavnost {n}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">— ni uganke —</span>
              )}
            </li>
          ))}
        </ul>
        <datalist id="planinka-planner-peaks">
          {peaks.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {days.isLoading && <div className="p-2 text-xs text-muted-foreground">Nalagam…</div>}
      </div>
    </div>
  );
}
