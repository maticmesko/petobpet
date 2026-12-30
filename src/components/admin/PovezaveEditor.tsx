import { useState } from "react";
import { PreviewModal } from "./PreviewModal";

interface Group {
  level: number;
  name: string;
  words: string[];
}
interface PovData {
  id?: string;
  name?: string;
  groups: Group[];
}

const LEVEL_LABELS = ["🟡 Rumena (lahko)", "🟢 Zelena", "🔵 Modra", "🟣 Vijolična (težko)"];

function defaultData(): PovData {
  return {
    name: "",
    groups: [
      { level: 0, name: "", words: ["", "", "", ""] },
      { level: 1, name: "", words: ["", "", "", ""] },
      { level: 2, name: "", words: ["", "", "", ""] },
      { level: 3, name: "", words: ["", "", "", ""] },
    ],
  };
}

function normalize(row: Record<string, unknown> | null): PovData {
  if (!row) return defaultData();
  const groups = Array.isArray(row.groups) ? (row.groups as Group[]) : [];
  const filled = [0, 1, 2, 3].map((lvl) => {
    const g = groups.find((x) => x.level === lvl) ?? groups[lvl];
    return {
      level: lvl,
      name: g?.name ?? "",
      words: [0, 1, 2, 3].map((i) => g?.words?.[i] ?? ""),
    };
  });
  return {
    id: typeof row.id === "string" ? row.id : undefined,
    name: typeof row.name === "string" ? row.name : "",
    groups: filled,
  };
}

function validate(d: PovData): string[] {
  const errs: string[] = [];
  if (!d.name?.trim()) errs.push("Vpiši ime eventa.");
  d.groups.forEach((g, i) => {
    if (!g.name.trim()) errs.push(`Skupina ${i + 1}: manjka ime.`);
    const empty = g.words.filter((w) => !w.trim()).length;
    if (empty > 0) errs.push(`Skupina "${g.name || i + 1}": manjka ${empty} besed.`);
  });
  // duplicates
  const all = d.groups.flatMap((g) => g.words.map((w) => w.trim().toUpperCase())).filter(Boolean);
  const dup = all.find((w, i) => all.indexOf(w) !== i);
  if (dup) errs.push(`Podvojena beseda: ${dup}`);
  return errs;
}

export function PovezaveEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Record<string, unknown> | null;
  onSave: (row: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [data, setData] = useState<PovData>(() => normalize(initial));
  const [preview, setPreview] = useState(false);
  const errs = validate(data);
  const valid = errs.length === 0;

  const setGroup = (i: number, patch: Partial<Group>) =>
    setData((d) => ({
      ...d,
      groups: d.groups.map((g, idx) => (idx === i ? { ...g, ...patch } : g)),
    }));
  const setWord = (gi: number, wi: number, v: string) =>
    setData((d) => ({
      ...d,
      groups: d.groups.map((g, idx) =>
        idx === gi ? { ...g, words: g.words.map((w, j) => (j === wi ? v.toUpperCase() : w)) } : g,
      ),
    }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg">
            Povezave — {initial?.id ? "uredi" : "nov"} event
          </h3>
          <button onClick={onCancel} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>

        <label className="block mt-4">
          <span className="text-xs font-bold uppercase text-muted-foreground">Ime eventa</span>
          <input
            value={data.name ?? ""}
            onChange={(e) => setData({ ...data, name: e.target.value })}
            placeholder="npr. Slovenska narava"
            className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm"
          />
        </label>

        <div className="mt-4 space-y-3">
          {data.groups.map((g, gi) => (
            <div key={gi} className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted-foreground w-24">
                  {LEVEL_LABELS[g.level]}
                </span>
                <input
                  value={g.name}
                  onChange={(e) => setGroup(gi, { name: e.target.value })}
                  placeholder="Ime skupine (npr. Vetrovi)"
                  className="flex-1 min-w-40 rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
              </div>
              <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-2">
                {g.words.map((w, wi) => (
                  <input
                    key={wi}
                    value={w}
                    onChange={(e) => setWord(gi, wi, e.target.value)}
                    placeholder={`Beseda ${wi + 1}`}
                    className={`rounded border px-2 py-1.5 text-sm uppercase ${w.trim() ? "border-border bg-background" : "border-red-300 bg-red-50"}`}
                  />
                ))}
              </div>
            </div>
          ))}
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
                name: data.name,
                groups: data.groups,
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
          data={{ kind: "povezave", groups: data.groups }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
