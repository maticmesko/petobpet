import { RotateCcw } from "lucide-react";
import { BAR_COLORS, GAME_COLOR, type AssetSpec } from "@/lib/social/spec";

export type SpecOverride = Partial<
  Pick<AssetSpec, "eyebrow" | "headline" | "sub" | "footnote" | "accent">
> & {
  quote?: string;
};

/** Uredi besedila in barvo vizuala pred izvozom. */
export function applyOverride(spec: AssetSpec, ov: SpecOverride | undefined): AssetSpec {
  if (!ov) return spec;
  const next: AssetSpec = { ...spec, ...ov };
  if (ov.quote !== undefined && spec.art?.type === "quote")
    next.art = { type: "quote", text: ov.quote };
  return next;
}

const SWATCHES = ["#141414", ...BAR_COLORS, GAME_COLOR.preklop!];

export function AssetEditor({
  spec,
  override,
  onChange,
  onReset,
}: {
  spec: AssetSpec;
  override: SpecOverride | undefined;
  onChange: (patch: SpecOverride) => void;
  onReset: () => void;
}) {
  const merged = applyOverride(spec, override);
  const dirty = Boolean(override && Object.keys(override).length);

  return (
    <div className="admin-card space-y-3 p-4">
      <div className="flex items-center justify-between">
        <div className="admin-eyebrow">Uredi vizual</div>
        {dirty && (
          <button
            className="flex items-center gap-1 bg-transparent text-[11px] font-semibold underline"
            onClick={onReset}
          >
            <RotateCcw className="h-3 w-3" /> ponastavi
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[12px] font-semibold">
          Nadnaslov
          <input
            className="mt-1 w-full font-normal"
            value={merged.eyebrow}
            onChange={(e) => onChange({ eyebrow: e.target.value })}
          />
        </label>
        <label className="block text-[12px] font-semibold">
          Noga (desno)
          <input
            className="mt-1 w-full font-normal"
            value={merged.footnote ?? ""}
            onChange={(e) => onChange({ footnote: e.target.value })}
          />
        </label>
      </div>

      <label className="block text-[12px] font-semibold">
        Naslov
        <textarea
          rows={2}
          className="mt-1 w-full font-normal"
          value={merged.headline}
          onChange={(e) => onChange({ headline: e.target.value })}
        />
      </label>

      <label className="block text-[12px] font-semibold">
        Podnaslov
        <textarea
          rows={2}
          className="mt-1 w-full font-normal"
          value={merged.sub ?? ""}
          onChange={(e) => onChange({ sub: e.target.value })}
        />
      </label>

      {spec.art?.type === "quote" && (
        <label className="block text-[12px] font-semibold">
          Besedilo v vizualu
          <textarea
            rows={3}
            className="mt-1 w-full font-normal"
            value={merged.art?.type === "quote" ? merged.art.text : ""}
            onChange={(e) => onChange({ quote: e.target.value })}
          />
        </label>
      )}

      <div>
        <div className="admin-eyebrow pb-1">Poudarna barva</div>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              aria-label={c}
              onClick={() => onChange({ accent: c })}
              className={`h-6 w-6 rounded-sm border ${
                merged.accent.toLowerCase() === c.toLowerCase()
                  ? "ring-2 ring-offset-1 ring-black"
                  : ""
              }`}
              style={{ background: c }}
            />
          ))}
          <input
            type="color"
            value={merged.accent}
            onChange={(e) => onChange({ accent: e.target.value })}
            className="h-7 w-10 p-0"
            aria-label="Barva po meri"
          />
        </div>
      </div>
    </div>
  );
}
