import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminGetCrossword, adminSaveCrossword } from "@/lib/bonus.functions";
import type { CrosswordEntry } from "@/lib/crossword/types";

interface Props {
  id: string;
  onClose: () => void;
}

/** Urejanje ene križanke do potankosti: naslov, datum, mreža, rešitev, namigi. */
export function CrosswordEditor({ id, onClose }: Props) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-crossword", id],
    queryFn: () => adminGetCrossword({ data: { id } }),
  });

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [pattern, setPattern] = useState<string[]>([]);
  const [solution, setSolution] = useState<string[]>([]);
  const [entries, setEntries] = useState<CrosswordEntry[]>([]);

  useEffect(() => {
    const p = q.data?.puzzle;
    if (!p) return;
    setTitle(p.title ?? "");
    setDate(p.publication_date ?? "");
    setPattern(p.pattern ?? []);
    setSolution(p.solution ?? []);
    setEntries((p.entries ?? []) as CrosswordEntry[]);
  }, [q.data]);

  const save = useMutation({
    mutationFn: () =>
      adminSaveCrossword({
        data: {
          id,
          title: title.trim(),
          pattern,
          solution,
          entries: entries.map((e) => ({
            dir: e.dir,
            r: e.r,
            c: e.c,
            len: e.len,
            w: e.w.toUpperCase(),
            clue: e.clue,
            ...(e.num !== undefined ? { num: e.num } : {}),
          })),
          publicationDate: date ? date : null,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-crossword"] });
      qc.invalidateQueries({ queryKey: ["crossword-month"] });
      qc.invalidateQueries({ queryKey: ["crosswords"] });
      qc.invalidateQueries({ queryKey: ["admin-archive"] });
      onClose();
    },
    onError: (e: Error) => alert(e.message),
  });

  const setRow = (which: "pattern" | "solution", i: number, value: string) => {
    const up = value.toUpperCase();
    if (which === "pattern") setPattern((p) => p.map((r, k) => (k === i ? up : r)));
    else setSolution((s) => s.map((r, k) => (k === i ? up : r)));
  };

  const updateEntry = (i: number, patch: Partial<CrosswordEntry>) =>
    setEntries((list) => list.map((e, k) => (k === i ? { ...e, ...patch } : e)));

  const p = q.data?.puzzle;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold">Urejanje križanke</div>
            {p && (
              <div className="text-xs text-muted-foreground">
                {p.variant} · {p.rows}×{p.cols}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1.5 text-xs font-bold"
          >
            Zapri
          </button>
        </div>

        {q.isLoading && <div className="text-xs text-muted-foreground">Nalagam…</div>}
        {!q.isLoading && !p && (
          <div className="text-xs text-red-600">Križanke ni mogoče najti.</div>
        )}

        {p && (
          <>
            <div className="flex flex-wrap gap-2">
              <label className="flex-1 min-w-40 text-xs">
                <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">
                  Naslov
                </div>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs">
                <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">
                  Datum objave
                </div>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Mreža (# = črno polje)
                </div>
                <div className="space-y-1">
                  {pattern.map((row, i) => (
                    <input
                      key={i}
                      value={row}
                      onChange={(e) => setRow("pattern", i, e.target.value)}
                      className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs tracking-widest"
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Rešitev
                </div>
                <div className="space-y-1">
                  {solution.map((row, i) => (
                    <input
                      key={i}
                      value={row}
                      onChange={(e) => setRow("solution", i, e.target.value)}
                      className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs tracking-widest"
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                Vnosi ({entries.length})
              </div>
              <ul className="max-h-[40vh] space-y-2 overflow-y-auto">
                {entries.map((e, i) => (
                  <li key={i} className="rounded-xl border border-border p-2 space-y-1">
                    <div className="flex flex-wrap items-center gap-1 text-xs">
                      <select
                        value={e.dir}
                        onChange={(ev) => updateEntry(i, { dir: ev.target.value as "H" | "V" })}
                        className="rounded border border-border bg-background px-1.5 py-1"
                      >
                        <option value="H">H</option>
                        <option value="V">V</option>
                      </select>
                      <input
                        type="number"
                        value={e.r}
                        onChange={(ev) => updateEntry(i, { r: Number(ev.target.value) })}
                        className="w-14 rounded border border-border bg-background px-1.5 py-1"
                        title="vrstica"
                      />
                      <input
                        type="number"
                        value={e.c}
                        onChange={(ev) => updateEntry(i, { c: Number(ev.target.value) })}
                        className="w-14 rounded border border-border bg-background px-1.5 py-1"
                        title="stolpec"
                      />
                      <input
                        value={e.w}
                        onChange={(ev) =>
                          updateEntry(i, {
                            w: ev.target.value.toUpperCase(),
                            len: ev.target.value.length,
                          })
                        }
                        className="flex-1 min-w-24 rounded border border-border bg-background px-2 py-1 font-mono uppercase"
                      />
                      {e.num !== undefined && (
                        <span className="rounded-full bg-muted px-2 py-0.5 font-bold tabular-nums">
                          #{e.num}
                        </span>
                      )}
                    </div>
                    <input
                      value={e.clue}
                      onChange={(ev) => updateEntry(i, { clue: ev.target.value })}
                      placeholder="Namig"
                      className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={onClose}
                className="rounded-full border border-border px-4 py-2 text-xs font-bold"
              >
                Prekliči
              </button>
              <button
                onClick={() => save.mutate()}
                disabled={save.isPending}
                className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
              >
                {save.isPending ? "Shranjujem…" : "Shrani"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
