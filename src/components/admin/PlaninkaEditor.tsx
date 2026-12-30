import { useState } from "react";
import { PEAK_CATALOG } from "@/lib/planinka-peaks";

interface PlaninkaRow {
  id?: string;
  peak?: string;
  difficulty?: number;
  name?: string | null;
  size?: number;
  checkpoints?: unknown;
  solution?: unknown;
}

export function PlaninkaEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Record<string, unknown>;
  onSave: (row: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const init = initial as PlaninkaRow;
  const [peak, setPeak] = useState<string>(String(init.peak ?? "Triglav"));
  const [difficulty, setDifficulty] = useState<number>(Number(init.difficulty ?? 3));

  const suggestions = Object.keys(PEAK_CATALOG).sort();

  const save = () => {
    const trimmed = peak.trim();
    if (!trimmed) {
      alert("Ime vrha ne sme biti prazno.");
      return;
    }
    onSave({
      ...initial,
      peak: trimmed,
      name: trimmed,
      difficulty,
      // Legacy NOT NULL polja — mreža se vedno generira iz datuma.
      size: 7,
      checkpoints: [],
      solution: [],
      blocked: [],
      walls: [],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Planinka event</h3>
          <button onClick={onCancel} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Mreža, skale in bariere se vsak dan avtomatsko generirajo iz datuma (največ 7×7). Tu
          urediš samo ime vrha in težavnost. Za popolnoma ročno mrežo uporabi bulk uvoz JSON.
        </p>

        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">
            Ime vrha
          </div>
          <input
            list="planinka-peak-suggestions"
            value={peak}
            onChange={(e) => setPeak(e.target.value)}
            placeholder="npr. Triglav"
            className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
          />
          <datalist id="planinka-peak-suggestions">
            {suggestions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Za znane slovenske vrhove se ob rešitvi prikažeta nadmorska višina in kratek funfact.
          </p>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">
            Težavnost (1 – 5)
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDifficulty(n)}
                className={`rounded-lg border px-2 py-2 text-sm font-bold ${
                  difficulty === n
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Mreža je vedno največ 7×7 (mobilna berljivost). Težavnost dvigujeta število skal
            (zaprtih polj) in barier med polji: 1 = 5×5, brez skal · 3 = 6×6, 2–4 skale in 3–6
            barier · 5 = 7×7, 4–7 skal in 8–13 barier. Točne vrednosti se dnevno spreminjajo.
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Prekliči
          </button>
          <button
            onClick={save}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            Shrani
          </button>
        </div>
      </div>
    </div>
  );
}
