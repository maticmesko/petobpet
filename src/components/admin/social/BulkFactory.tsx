import { useState } from "react";
import { Download, Factory, Loader2 } from "lucide-react";
import { adminGetDaily } from "@/lib/admin.functions";
import { adminGetCrossword, getCrosswordAvailability } from "@/lib/bonus.functions";
import { buildSpecs, type CwMap, type DailyLike, type WeeklyLike } from "@/lib/social/build";
import { downloadCanvas, renderAsset } from "@/lib/social/render";
import { FORMATS, type AssetSpec, type FormatKey } from "@/lib/social/spec";
import { formatDateSlovenian } from "@/lib/time";

type Day = { date: string; specs: AssetSpec[] };

const RANGES: Array<{ id: string; label: string; days: number | "month" }> = [
  { id: "today", label: "Danes", days: 1 },
  { id: "d7", label: "Naslednjih 7 dni", days: 7 },
  { id: "d14", label: "Naslednjih 14 dni", days: 14 },
  { id: "month", label: "Ta mesec", days: "month" },
];

function shift(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function datesFor(start: string, days: number | "month") {
  if (days === "month") {
    const [y, m] = start.split("-").map(Number);
    const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
    const out: string[] = [];
    for (let d = 1; d <= last; d++)
      out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    return out;
  }
  return Array.from({ length: days }, (_, i) => shift(start, i));
}

async function loadCw(date: string): Promise<CwMap> {
  const out: CwMap = {};
  try {
    const av = await getCrosswordAvailability({ data: { date } });
    for (const [variant, id] of Object.entries(av.puzzleIds ?? {})) {
      if (!id) continue;
      const res = await adminGetCrossword({ data: { id } });
      const p = res.puzzle as unknown as {
        pattern?: string[];
        solution?: string[];
        title?: string;
      } | null;
      if (p?.pattern)
        out[variant] = { pattern: p.pattern, solution: p.solution ?? [], title: p.title ?? "" };
    }
  } catch {
    /* neobvezno */
  }
  return out;
}

/** Bulk Content Factory — vnaprej pripravi vizuale za več izdaj. */
export function BulkFactory({
  startDate,
  weekly,
  featureGame,
  onOpenDate,
}: {
  startDate: string;
  weekly: WeeklyLike | null | undefined;
  featureGame: string;
  onOpenDate: (date: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [bank, setBank] = useState<Day[] | null>(null);
  const [rangeLabel, setRangeLabel] = useState("");
  const [exporting, setExporting] = useState(false);

  const generate = async (r: { id: string; label: string; days: number | "month" }) => {
    setBusy(r.id);
    setBank(null);
    const dates = datesFor(startDate, r.days);
    const days: Day[] = [];
    for (const [i, date] of dates.entries()) {
      setProgress(`${i + 1}/${dates.length} · ${date}`);
      try {
        const daily = (await adminGetDaily({ data: { date } })) as unknown as DailyLike;
        const cw = await loadCw(date);
        const specs = buildSpecs({ date, daily, cw, weekly: weekly ?? null, featureGame });
        if (specs.length) days.push({ date, specs });
      } catch {
        /* dan brez vsebine */
      }
    }
    setBank(days);
    setRangeLabel(r.label);
    setBusy(null);
    setProgress("");
  };

  const exportDay = async (day: Day) => {
    setExporting(true);
    try {
      await document.fonts.ready.catch(() => undefined);
      for (const spec of day.specs) {
        const f: FormatKey = spec.formats[0]!;
        const c = document.createElement("canvas");
        await renderAsset(c, spec, f);
        await downloadCanvas(
          c,
          `top5ob5-${day.date}-${spec.kind}${spec.gameKey ? `-${spec.gameKey}` : ""}-${f}.png`,
        );
        await new Promise((res) => setTimeout(res, 200));
      }
    } finally {
      setExporting(false);
    }
  };

  const total = (bank ?? []).reduce((a, d) => a + d.specs.length, 0);

  return (
    <div className="admin-card space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Factory className="h-4 w-4" />
        <div className="admin-eyebrow">Bulk Content Factory</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button
            key={r.id}
            disabled={Boolean(busy)}
            onClick={() => void generate(r)}
            className="flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold disabled:opacity-50"
          >
            {busy === r.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {r.label}
          </button>
        ))}
        {busy && <span className="text-[11px] text-[color:var(--admin-muted)]">{progress}</span>}
      </div>

      {bank && (
        <div className="space-y-2">
          <div className="text-[12px] font-bold">
            Content bank · {rangeLabel} — {total} vizualov za {bank.length}{" "}
            {bank.length === 1 ? "izdajo" : "izdaj"}
          </div>
          {bank.length === 0 && (
            <div className="text-[12px] text-[color:var(--admin-muted)]">
              Za izbrano obdobje ni pripravljenih izdaj. Najprej načrtuj uganke v koledarju.
            </div>
          )}
          <ul className="divide-y divide-[color:var(--admin-line)]">
            {bank.map((d) => (
              <li key={d.date} className="flex flex-wrap items-center gap-2 py-2 text-[12px]">
                <span className="font-semibold">{formatDateSlovenian(d.date)}</span>
                <span className="text-[color:var(--admin-muted)]">{d.specs.length} assetov</span>
                <span className="flex flex-wrap gap-1">
                  {[...new Set(d.specs.map((s) => s.section))].map((s) => (
                    <span
                      key={s}
                      className="rounded-sm bg-[oklch(0.96_0.004_250)] px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      {s}
                    </span>
                  ))}
                </span>
                <span className="ml-auto flex gap-2">
                  <button
                    className="bg-transparent font-semibold underline"
                    onClick={() => onOpenDate(d.date)}
                  >
                    kuriraj
                  </button>
                  <button
                    className="flex items-center gap-1 bg-transparent font-semibold underline disabled:opacity-50"
                    disabled={exporting}
                    onClick={() => void exportDay(d)}
                  >
                    <Download className="h-3 w-3" /> izvozi (
                    {FORMATS[d.specs[0]!.formats[0]!].short}…)
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
