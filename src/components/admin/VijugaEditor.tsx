import { useState } from "react";
import { PreviewModal } from "./PreviewModal";

interface Word {
  word: string;
  path: [number, number][];
}
interface VijData {
  id?: string;
  theme: string;
  icon?: string;
  grid: string[];
  words: Word[];
}

function normalize(row: Record<string, unknown> | null): VijData {
  if (!row)
    return { theme: "", icon: "〰️", grid: ["ABCDEF", "GHIJKL", "MNOPQR", "STUVWX"], words: [] };
  return {
    id: typeof row.id === "string" ? row.id : undefined,
    theme: (row.theme as string) ?? "",
    icon: (row.icon as string) ?? "〰️",
    grid: Array.isArray(row.grid) ? (row.grid as string[]) : [],
    words: Array.isArray(row.words) ? (row.words as Word[]) : [],
  };
}

function validate(d: VijData): string[] {
  const errs: string[] = [];
  if (!d.theme.trim()) errs.push("Vpiši temo.");
  if (d.grid.length < 3) errs.push("Mreža potrebuje vsaj 3 vrstice.");
  const cols = d.grid[0]?.length ?? 0;
  if (cols < 3) errs.push("Mreža potrebuje vsaj 3 stolpce.");
  if (d.grid.some((r) => r.length !== cols))
    errs.push("Vse vrstice mreže morajo biti enako dolge.");
  if (d.words.length < 1) errs.push("Dodaj vsaj eno besedo s potjo.");
  d.words.forEach((w, i) => {
    if (!w.word.trim()) errs.push(`Beseda ${i + 1}: manjka besedilo.`);
    if (w.path.length !== w.word.trim().length)
      errs.push(
        `Beseda "${w.word}": pot ima ${w.path.length} celic, beseda pa ${w.word.length} črk.`,
      );
    // path continuity check
    for (let j = 1; j < w.path.length; j++) {
      const [r1, c1] = w.path[j - 1];
      const [r2, c2] = w.path[j];
      if (Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2)) > 1)
        errs.push(`Beseda "${w.word}": pot ni zvezna.`);
    }
    // letters match grid
    for (let j = 0; j < w.path.length; j++) {
      const [r, c] = w.path[j];
      const ch = d.grid[r]?.[c];
      if (ch && ch.toUpperCase() !== w.word[j]?.toUpperCase()) {
        errs.push(`Beseda "${w.word}": ${j + 1}. črka (${w.word[j]}) se ne ujema z mrežo (${ch}).`);
      }
    }
  });
  return errs;
}

export function VijugaEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Record<string, unknown> | null;
  onSave: (row: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [data, setData] = useState<VijData>(() => normalize(initial));
  const [preview, setPreview] = useState(false);
  const [drawingIdx, setDrawingIdx] = useState<number | null>(null);
  const errs = validate(data);
  const valid = errs.length === 0;

  const cols = data.grid[0]?.length ?? 0;
  const rows = data.grid.length;

  const setGridCell = (r: number, c: number, ch: string) => {
    const clean = (ch || " ").slice(-1).toUpperCase();
    setData((d) => {
      const grid = [...d.grid];
      const row = grid[r].split("");
      row[c] = clean;
      grid[r] = row.join("");
      return { ...d, grid };
    });
  };
  const resizeCols = (n: number) =>
    setData((d) => ({
      ...d,
      grid: d.grid.map((r) => (r.length < n ? r.padEnd(n, "A") : r.slice(0, n))),
    }));
  const resizeRows = (n: number) =>
    setData((d) => {
      const cur = d.grid.length;
      if (n === cur) return d;
      if (n > cur)
        return {
          ...d,
          grid: [...d.grid, ...Array.from({ length: n - cur }, () => "A".repeat(cols || 4))],
        };
      return { ...d, grid: d.grid.slice(0, n) };
    });

  const addWord = () => setData((d) => ({ ...d, words: [...d.words, { word: "", path: [] }] }));
  const removeWord = (i: number) =>
    setData((d) => ({ ...d, words: d.words.filter((_, idx) => idx !== i) }));
  const setWord = (i: number, patch: Partial<Word>) =>
    setData((d) => ({
      ...d,
      words: d.words.map((w, idx) => (idx === i ? { ...w, ...patch } : w)),
    }));

  const handleCellClick = (r: number, c: number) => {
    if (drawingIdx === null) return;
    setData((d) => {
      const words = [...d.words];
      const cur = { ...words[drawingIdx] };
      const path = [...cur.path];
      // toggle: if last cell in path, remove; otherwise append if adjacent (or first)
      const last = path[path.length - 1];
      if (last && last[0] === r && last[1] === c) {
        path.pop();
      } else {
        if (path.length === 0 || Math.max(Math.abs(last[0] - r), Math.abs(last[1] - c)) <= 1) {
          if (!path.some(([pr, pc]) => pr === r && pc === c)) path.push([r, c]);
        }
      }
      cur.path = path;
      // auto-fill word letters from grid cells if word is empty/shorter
      const letters = path.map(([pr, pc]) => (d.grid[pr]?.[pc] ?? "").toUpperCase()).join("");
      if (!cur.word || cur.word.length <= path.length) cur.word = letters;
      words[drawingIdx] = cur;
      return { ...d, words };
    });
  };

  const pathIndexAt = (r: number, c: number) => {
    if (drawingIdx === null) return -1;
    const w = data.words[drawingIdx];
    return w.path.findIndex(([pr, pc]) => pr === r && pc === c);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg">Vijuga — {initial?.id ? "uredi" : "nov"} event</h3>
          <button onClick={onCancel} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>

        <div className="mt-4 grid grid-cols-[80px_1fr] gap-2">
          <label>
            <span className="text-xs font-bold uppercase text-muted-foreground">Ikona</span>
            <input
              value={data.icon ?? ""}
              onChange={(e) => setData({ ...data, icon: e.target.value })}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-2 text-lg text-center"
            />
          </label>
          <label>
            <span className="text-xs font-bold uppercase text-muted-foreground">Tema</span>
            <input
              value={data.theme}
              onChange={(e) => setData({ ...data, theme: e.target.value })}
              placeholder="npr. V kuhinji"
              className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-4 flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1">
            Vrstice
            <input
              type="number"
              min={3}
              max={12}
              value={rows}
              onChange={(e) => resizeRows(Math.max(3, Math.min(12, Number(e.target.value))))}
              className="w-16 rounded border border-border bg-background px-1 py-0.5"
            />
          </label>
          <label className="flex items-center gap-1">
            Stolpci
            <input
              type="number"
              min={3}
              max={12}
              value={cols}
              onChange={(e) => resizeCols(Math.max(3, Math.min(12, Number(e.target.value))))}
              className="w-16 rounded border border-border bg-background px-1 py-0.5"
            />
          </label>
        </div>

        <div className="mt-3 inline-block rounded-lg border border-border p-2 bg-muted/40 overflow-auto">
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 2rem)` }}>
            {data.grid.map((row, r) =>
              row.split("").map((ch, c) => {
                const idx = pathIndexAt(r, c);
                const isPath = idx >= 0;
                return (
                  <div key={`${r}-${c}`} className="relative">
                    <input
                      value={ch}
                      onChange={(e) => setGridCell(r, c, e.target.value)}
                      onClick={() => handleCellClick(r, c)}
                      maxLength={1}
                      className={`w-8 h-8 text-center font-bold uppercase rounded ${isPath ? "bg-emerald-300 text-black" : "bg-background"} border border-border`}
                    />
                    {isPath && (
                      <span className="absolute -top-1 -right-1 text-[9px] bg-emerald-600 text-white rounded-full w-4 h-4 flex items-center justify-center">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <div className="text-xs font-bold uppercase text-muted-foreground">Besede & poti</div>
          {data.words.map((w, i) => (
            <div
              key={i}
              className={`rounded-lg border p-2 ${drawingIdx === i ? "border-emerald-400 bg-emerald-50" : "border-border"}`}
            >
              <div className="flex items-center gap-2">
                <input
                  value={w.word}
                  onChange={(e) => setWord(i, { word: e.target.value.toUpperCase() })}
                  placeholder="BESEDA"
                  className="flex-1 rounded border border-border bg-background px-2 py-1.5 text-sm uppercase"
                />
                <button
                  onClick={() => setDrawingIdx(drawingIdx === i ? null : i)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${drawingIdx === i ? "bg-emerald-600 text-white" : "bg-muted"}`}
                >
                  {drawingIdx === i ? "✓ Končaj" : "🖱 Nariši pot"}
                </button>
                <button
                  onClick={() => setWord(i, { path: [] })}
                  className="text-xs text-muted-foreground"
                >
                  Počisti
                </button>
                <button onClick={() => removeWord(i)} className="text-xs text-red-600">
                  🗑
                </button>
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                Pot: {w.path.length} celic ({w.word.length} črk)
              </div>
            </div>
          ))}
          <button
            onClick={addWord}
            className="w-full rounded-lg border border-dashed border-border py-2 text-sm font-bold text-muted-foreground hover:bg-muted"
          >
            + beseda
          </button>
        </div>

        {errs.length > 0 && (
          <ul className="mt-3 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs p-2 space-y-0.5">
            {errs.map((e, i) => (
              <li key={i}>• {e}</li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2 justify-end">
          <button
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Prekliči
          </button>
          <button
            onClick={() => setPreview(true)}
            disabled={!valid}
            className="rounded-full border border-primary text-primary px-4 py-2 text-sm font-bold disabled:opacity-40"
          >
            ▶ Preizkusi
          </button>
          <button
            onClick={() =>
              onSave({
                ...(initial?.id ? { id: initial.id } : {}),
                theme: data.theme,
                icon: data.icon,
                grid: data.grid,
                words: data.words,
              })
            }
            disabled={!valid}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-40"
          >
            Shrani
          </button>
        </div>
      </div>

      {preview && (
        <PreviewModal
          data={{ kind: "vijuga", theme: data.theme, grid: data.grid, words: data.words }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
