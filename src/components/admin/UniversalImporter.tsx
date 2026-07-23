import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { adminBulkImportEvents } from "@/lib/admin.functions";

type EvTable = "povezave_events" | "casovnica_events" | "vijuga_events";

interface DetectedEvent {
  table: EvTable;
  row: Record<string, unknown>;
  label: string;
}

function detectAndNormalize(raw: unknown): DetectedEvent | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Ni objekt." };
  const r = raw as Record<string, unknown>;

  // POVEZAVE: has `groups` array with `level`/`name`/`words`
  if (Array.isArray(r.groups)) {
    const groups = (r.groups as Array<Record<string, unknown>>).map((g, i) => ({
      level: typeof g.level === "number" ? g.level : i,
      name: String(g.name ?? ""),
      words: Array.isArray(g.words) ? (g.words as string[]).map((w) => String(w).toUpperCase()) : [],
    }));
    return {
      table: "povezave_events",
      row: { name: String(r.name ?? r.theme ?? "Uvožen event"), groups },
      label: `Povezave · ${groups.map((g) => g.name).filter(Boolean).join(", ")}`,
    };
  }

  // ČASOVNICA: has `items` array with `year`/`text`
  if (Array.isArray(r.items) && (r.items as unknown[]).every((it) => it && typeof it === "object" && "year" in (it as object))) {
    return {
      table: "casovnica_events",
      row: {
        theme: String(r.theme ?? "Časovnica"),
        icon: String(r.icon ?? "📅"),
        items: r.items,
      },
      label: `Časovnica · ${String(r.theme ?? "")} (${(r.items as unknown[]).length} dogodkov)`,
    };
  }

  // VIJUGA: has `rows` (or `grid`) + `words`
  const gridSource = Array.isArray(r.grid) ? r.grid : Array.isArray(r.rows) ? r.rows : null;
  if (gridSource && Array.isArray(r.words)) {
    const grid = (gridSource as string[]).map((s) => String(s).toUpperCase());
    const words = (r.words as Array<Record<string, unknown>>).map((w) => {
      const pathSrc = Array.isArray(w.path) ? w.path : Array.isArray(w.cells) ? w.cells : [];
      const path = (pathSrc as Array<[number, number]>).map(([a, b]) => [Number(a), Number(b)] as [number, number]);
      return { word: String(w.word ?? "").toUpperCase(), path };
    });
    return {
      table: "vijuga_events",
      row: {
        theme: String(r.theme ?? "Vijuga"),
        icon: String(r.icon ?? "〰️"),
        grid,
        words,
      },
      label: `Vijuga · ${String(r.theme ?? "")} (${grid.length}×${grid[0]?.length ?? 0}, ${words.length} besed)`,
    };
  }

  return { error: "Ne prepoznam formata (potrebujem `groups`, `items` ali `grid`/`rows`+`words`)." };
}

export function UniversalImporter({ onImported }: { onImported: () => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedEvent[]>([]);

  const importMut = useMutation({
    mutationFn: async (items: DetectedEvent[]) => {
      const byTable: Record<EvTable, Array<Record<string, unknown>>> = {
        povezave_events: [], casovnica_events: [], vijuga_events: [],
      };
      for (const d of items) byTable[d.table].push(d.row);
      const results: Array<{ table: EvTable; count: number }> = [];
      for (const [table, rows] of Object.entries(byTable) as Array<[EvTable, Array<Record<string, unknown>>]>) {
        if (rows.length === 0) continue;
        const r = await adminBulkImportEvents({ data: { table, rows } });
        results.push({ table, count: r.count });
      }
      return results;
    },
    onSuccess: (results) => {
      const summary = results.map((r) => `${r.table.replace("_events", "")}: ${r.count}`).join(", ");
      setMsg(`Uvoženo — ${summary}`);
      setDetected([]); setText("");
      onImported();
    },
    onError: (e: Error) => setErr(e.message),
  });

  const parse = (source: string) => {
    setErr(null); setMsg(null); setDetected([]);
    try {
      const parsed = JSON.parse(source);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const results: DetectedEvent[] = [];
      const errors: string[] = [];
      arr.forEach((item, i) => {
        const r = detectAndNormalize(item);
        if ("error" in r) errors.push(`#${i + 1}: ${r.error}`);
        else results.push(r);
      });
      if (errors.length && results.length === 0) { setErr(errors.join("\n")); return; }
      if (errors.length) setErr(`Preskočeno ${errors.length}: ${errors.join("; ")}`);
      setDetected(results);
    } catch (e) {
      setErr(`Napačen JSON: ${String(e)}`);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErr(null); setMsg(null); setDetected([]);
    const all: unknown[] = [];
    const errors: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const t = await f.text();
        const p = JSON.parse(t);
        if (Array.isArray(p)) all.push(...p);
        else all.push(p);
      } catch (e) {
        errors.push(`${f.name}: ${String(e)}`);
      }
    }
    if (all.length === 0) { setErr(errors.join("\n") || "Ni podatkov."); return; }
    // Reuse parse via serialized form to run detection uniformly.
    const results: DetectedEvent[] = [];
    all.forEach((item, i) => {
      const r = detectAndNormalize(item);
      if ("error" in r) errors.push(`#${i + 1}: ${r.error}`);
      else results.push(r);
    });
    if (results.length === 0) { setErr(errors.join("\n") || "Ni prepoznanih eventov."); return; }
    if (errors.length) setErr(`Preskočeno: ${errors.join("; ")}`);
    setDetected(results);
  };

  return (
    <section className="rounded-2xl bg-card border border-border p-4 space-y-3">
      <div>
        <h2 className="font-bold">Hitri uvoz uganke</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Naloži enega ali več <code>.json</code> fajlov (Povezave, Časovnica ali Vijuga). Tip igre se zazna avtomatsko.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="rounded-full bg-primary text-primary-foreground px-4 py-2 text-xs font-bold cursor-pointer">
          📁 Izberi JSON fajl(e)
          <input type="file" accept="application/json,.json" multiple className="hidden"
            onChange={(e) => handleFiles(e.target.files)} />
        </label>
        <span className="text-xs text-muted-foreground">ali prilepi spodaj</span>
      </div>

      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); if (e.target.value.trim()) parse(e.target.value); else setDetected([]); }}
        placeholder='Prilepi vsebino .json datoteke (en objekt ali polje objektov)…'
        className="w-full h-40 rounded border border-border bg-background p-2 font-mono text-xs" />

      {err && <div className="whitespace-pre-wrap rounded bg-red-50 border border-red-200 text-red-700 text-xs p-2">{err}</div>}
      {msg && <div className="rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-2">{msg}</div>}

      {detected.length > 0 && (
        <div className="rounded-lg border border-border p-3 space-y-2">
          <div className="text-xs font-bold uppercase text-muted-foreground">Zaznano: {detected.length}</div>
          <ul className="text-sm space-y-1 max-h-48 overflow-y-auto">
            {detected.map((d, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">{d.table.replace("_events", "")}</span>
                <span className="text-xs">{d.label}</span>
              </li>
            ))}
          </ul>
          <button onClick={() => importMut.mutate(detected)} disabled={importMut.isPending}
            className="w-full rounded-full bg-primary py-2 text-sm font-bold text-primary-foreground disabled:opacity-40">
            {importMut.isPending ? "Uvažam…" : `Uvozi ${detected.length} event(-e/-ov)`}
          </button>
        </div>
      )}
    </section>
  );
}
