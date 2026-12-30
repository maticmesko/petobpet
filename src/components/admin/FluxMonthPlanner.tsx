import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminFluxMonth, adminGenerateFluxMonth, adminUpdateFluxDay } from "@/lib/admin.functions";

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const SIZE_BY_DIFF: Record<number, number> = { 1: 4, 2: 5, 3: 6, 4: 8, 5: 10 };

/** Mesečni planer za Preklop: generira plošče za cel mesec, težavnost 1–5 (do 10×10). */
export function FluxMonthPlanner() {
  const qc = useQueryClient();
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [difficulty, setDifficulty] = useState<number | null>(null);

  const days = useQuery({
    queryKey: ["flux-month", month],
    queryFn: () => adminFluxMonth({ data: { month } }),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["flux-month"] });
    qc.invalidateQueries({ queryKey: ["admin-calendar"] });
    qc.invalidateQueries({ queryKey: ["admin-coverage"] });
    qc.invalidateQueries({ queryKey: ["admin-archive"] });
  };

  const gen = useMutation({
    mutationFn: (overwrite: boolean) =>
      adminGenerateFluxMonth({ data: { month, difficulty, overwrite } }),
    onSuccess: (r) => {
      refresh();
      alert(`Ustvarjenih: ${r.created} · preskočenih: ${r.skipped}`);
    },
    onError: (e: Error) => alert(e.message),
  });

  const update = useMutation({
    mutationFn: (v: { date: string; difficulty: number }) => adminUpdateFluxDay({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => alert(e.message),
  });

  const rows = days.data ?? [];
  const missing = rows.filter((r) => !r.boardId).length;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div>
        <div className="text-sm font-bold">🔲 Preklop — mesečni planer</div>
        <p className="text-xs text-muted-foreground">
          Ustvari ploščo za vsak dan meseca. Težavnost 1–5 določa velikost mreže (1 = 4×4, 2 = 5×5,
          3 = 6×6, 4 = 8×8, 5 = 10×10) in število potrebnih potez. Sprememba težavnosti ploščo takoj
          ponovno zgenerira.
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
                {n} · {SIZE_BY_DIFF[n]}×{SIZE_BY_DIFF[n]}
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
            if (confirm("Prepišem VSE dneve tega meseca z novimi ploščami?")) gen.mutate(true);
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
              <span className="w-16 shrink-0 text-xs text-muted-foreground tabular-nums">
                {r.size ? `${r.size}×${r.size}` : "—"}
              </span>
              <select
                value={r.difficulty ?? ""}
                onChange={(e) =>
                  update.mutate({ date: r.date, difficulty: Number(e.target.value) })
                }
                className="rounded border border-border bg-background px-2 py-1 text-sm"
              >
                {!r.boardId && <option value="">— ni plošče —</option>}
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    Težavnost {n}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        {days.isLoading && <div className="p-2 text-xs text-muted-foreground">Nalagam…</div>}
      </div>
    </div>
  );
}
