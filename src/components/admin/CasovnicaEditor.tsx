import { useState } from "react";
import { PreviewModal } from "./PreviewModal";

interface Item {
  text: string;
  year: number;
  yearLabel?: string;
  fact?: string;
}
interface CasData {
  id?: string;
  theme: string;
  icon?: string;
  items: Item[];
}

function normalize(row: Record<string, unknown> | null): CasData {
  if (!row)
    return {
      theme: "",
      icon: "📅",
      items: Array.from({ length: 5 }, () => ({ text: "", year: 2000, yearLabel: "", fact: "" })),
    };
  return {
    id: typeof row.id === "string" ? row.id : undefined,
    theme: (row.theme as string) ?? "",
    icon: (row.icon as string) ?? "📅",
    items: Array.isArray(row.items) ? (row.items as Item[]) : [],
  };
}

function validate(d: CasData): string[] {
  const errs: string[] = [];
  if (!d.theme.trim()) errs.push("Vpiši temo.");
  if (d.items.length < 3) errs.push("Potrebnih je vsaj 3 dogodkov.");
  d.items.forEach((it, i) => {
    if (!it.text.trim()) errs.push(`Dogodek ${i + 1}: manjka opis.`);
    if (!Number.isFinite(it.year)) errs.push(`Dogodek ${i + 1}: manjka letnica.`);
  });
  const years = d.items.map((it) => it.year);
  const dup = years.find((y, i) => years.indexOf(y) !== i);
  if (dup !== undefined) errs.push(`Podvojena letnica: ${dup}`);
  return errs;
}

export function CasovnicaEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Record<string, unknown> | null;
  onSave: (row: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [data, setData] = useState<CasData>(() => normalize(initial));
  const [preview, setPreview] = useState(false);
  const errs = validate(data);
  const valid = errs.length === 0;

  const setItem = (i: number, patch: Partial<Item>) =>
    setData((d) => ({
      ...d,
      items: d.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    }));
  const addItem = () =>
    setData((d) => ({
      ...d,
      items: [...d.items, { text: "", year: 2000, yearLabel: "", fact: "" }],
    }));
  const removeItem = (i: number) =>
    setData((d) => ({ ...d, items: d.items.filter((_, idx) => idx !== i) }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg">
            Časovnica — {initial?.id ? "uredi" : "nov"} event
          </h3>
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
              placeholder="npr. Slovenska zgodovina"
              className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-4 space-y-2">
          {data.items.map((it, i) => (
            <div key={i} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-bold text-muted-foreground">Dogodek {i + 1}</div>
                <button onClick={() => removeItem(i)} className="text-xs text-red-600">
                  🗑
                </button>
              </div>
              <div className="grid grid-cols-[1fr_100px] gap-2">
                <input
                  value={it.text}
                  onChange={(e) => setItem(i, { text: e.target.value })}
                  placeholder="Opis dogodka"
                  className={`rounded border px-2 py-1.5 text-sm ${it.text.trim() ? "border-border bg-background" : "border-red-300 bg-red-50"}`}
                />
                <input
                  type="number"
                  value={it.year}
                  onChange={(e) => setItem(i, { year: Number(e.target.value) })}
                  placeholder="Leto"
                  className="rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  value={it.yearLabel ?? ""}
                  onChange={(e) => setItem(i, { yearLabel: e.target.value })}
                  placeholder="Oznaka (neobv., npr. „ok. 1848”)"
                  className="rounded border border-border bg-background px-2 py-1.5 text-xs"
                />
                <input
                  value={it.fact ?? ""}
                  onChange={(e) => setItem(i, { fact: e.target.value })}
                  placeholder="Dodatno dejstvo (neobv.)"
                  className="rounded border border-border bg-background px-2 py-1.5 text-xs"
                />
              </div>
            </div>
          ))}
          <button
            onClick={addItem}
            className="w-full rounded-lg border border-dashed border-border py-2 text-sm font-bold text-muted-foreground hover:bg-muted"
          >
            + dogodek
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
                items: data.items,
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
          data={{ kind: "casovnica", theme: data.theme, icon: data.icon, items: data.items }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
