import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminCrosswordMonth,
  adminListCrosswords,
  adminSetCrosswordDate,
  adminClearCrosswordDate,
} from "@/lib/bonus.functions";
import { CrosswordEditor } from "./CrosswordEditor";

type Variant = "mini" | "midi" | "skandi";

const VARIANT_LABEL: Record<Variant, string> = {
  mini: "Mini (5×5)",
  midi: "Midi (7×7)",
  skandi: "Vikend skandinavka",
};

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatNum(n: number) {
  const s = String(n);
  return "#" + (s.length < 3 ? s.padStart(3, "0") : s);
}

/** Planer križank z isto infrastrukturo kot obvezne igre: zaporedne številke, urnik, urejanje. */
export function CrosswordPlanner({ variant: fixedVariant }: { variant?: Variant } = {}) {
  const qc = useQueryClient();
  const [variant, setVariant] = useState<Variant>(fixedVariant ?? "mini");
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [editing, setEditing] = useState<string | null>(null);

  const days = useQuery({
    queryKey: ["crossword-month", variant, month],
    queryFn: () => adminCrosswordMonth({ data: { variant, month } }),
  });

  const inventory = useQuery({
    queryKey: ["crosswords", variant],
    queryFn: () => adminListCrosswords({ data: { variant } }),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["crossword-month"] });
    qc.invalidateQueries({ queryKey: ["crosswords"] });
    qc.invalidateQueries({ queryKey: ["admin-archive"] });
  };

  const clearDate = useMutation({
    mutationFn: (v: { variant: Variant; date: string }) => adminClearCrosswordDate({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => alert(e.message),
  });

  const setDate = useMutation({
    mutationFn: (v: { id: string; date: string | null }) => adminSetCrosswordDate({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => alert(e.message),
  });

  const rows = days.data?.days ?? [];
  // Zaloga: vse križanke te vrste — isto uganko lahko načrtuješ za več dni
  // (npr. skandinavka za cel vikend); igralcu se rezultat ne resetira.
  const pool = inventory.data?.items ?? [];
  const missing = rows.filter((r) => !r.id).length;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div>
        <div className="text-sm font-bold">🔠 Križanke — planer</div>
        <p className="text-xs text-muted-foreground">
          Vsaka križanka dobi zaporedno arhivsko številko, enako kot obvezne igre. Iz zaloge jo
          dodeliš dnevu, nato jo lahko v celoti urejaš. Isto križanko lahko dodeliš več dnem (npr.
          skandinavko za cel vikend) — igralcu se rezultat ne resetira. Če za dan ni križanke, se
          enostavno ne prikaže.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className={`text-xs ${fixedVariant ? "hidden" : ""}`}>
          <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">Vrsta</div>
          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value as Variant)}
            className="rounded border border-border bg-background px-2 py-1.5 text-sm"
          >
            {(Object.keys(VARIANT_LABEL) as Variant[]).map((v) => (
              <option key={v} value={v}>
                {VARIANT_LABEL[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">Mesec</div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value || month)}
            className="rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <div className="text-xs text-muted-foreground">
          Manjka: <strong>{missing}</strong> · v zalogi: <strong>{pool.length}</strong>
        </div>
      </div>

      <div className="max-h-[45vh] overflow-y-auto">
        <ul className="divide-y divide-border text-sm">
          {rows.map((r) => (
            <li key={r.date} className="flex flex-wrap items-center gap-2 py-2">
              <span className="w-24 shrink-0 tabular-nums text-xs font-bold">{r.date}</span>
              {r.id ? (
                <>
                  <span className="w-14 shrink-0 font-mono text-xs tabular-nums">
                    {r.number !== null ? formatNum(r.number) : "—"}
                  </span>
                  <span className="flex-1 min-w-32 truncate text-xs">{r.title}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {r.size} · {r.status ?? "—"}
                  </span>
                  <button
                    onClick={() => setEditing(r.id!)}
                    className="rounded-full border border-border px-3 py-1 text-xs font-bold"
                  >
                    Uredi
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Odstranim s tega dneva (vrne v zalogo)?"))
                        clearDate.mutate({ variant, date: r.date });
                    }}
                    className="rounded-full border border-border px-3 py-1 text-xs font-bold text-red-600"
                  >
                    ×
                  </button>
                </>
              ) : (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setDate.mutate({ id: e.target.value, date: r.date });
                  }}
                  className="flex-1 min-w-40 rounded border border-border bg-background px-2 py-1 text-xs"
                >
                  <option value="">— dodeli iz zaloge —</option>
                  {pool.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.rows}×{p.cols})
                      {p.scheduledDates?.length
                        ? ` · že: ${p.scheduledDates.join(", ")}`
                        : " · zaloga"}
                    </option>
                  ))}
                </select>
              )}
            </li>
          ))}
        </ul>
        {days.isLoading && <div className="p-2 text-xs text-muted-foreground">Nalagam…</div>}
      </div>

      {editing && <CrosswordEditor id={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
