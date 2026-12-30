import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import {
  adminBulkImportEvents,
  adminSetDailyEvent,
  adminAutoAssignEvent,
} from "@/lib/admin.functions";
import { adminImportCrosswords } from "@/lib/bonus.functions";

type EvTable = "povezave_events" | "casovnica_events" | "vijuga_events" | "planinka_events";
type GameKey = "povezave" | "casovnica" | "vijuga" | "planinka";

const TABLE_BY_GAME: Record<GameKey, EvTable> = {
  povezave: "povezave_events",
  casovnica: "casovnica_events",
  vijuga: "vijuga_events",
  planinka: "planinka_events",
};

interface DetectedEvent {
  table: EvTable;
  game: GameKey;
  row: Record<string, unknown>;
  label: string;
  assignDate?: string;
}

function normalizeGameKey(raw: unknown): GameKey | null {
  if (typeof raw !== "string") return null;
  const k = raw.toLowerCase().trim();
  if (k === "povezave") return "povezave";
  if (k === "casovnica" || k === "časovnica") return "casovnica";
  if (k === "vijuga") return "vijuga";
  if (k === "planinka" || k === "laninka") return "planinka";
  return null;
}

function firstNonEmptyText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function detectAndNormalize(raw: unknown): DetectedEvent | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Ni objekt." };
  let r = raw as Record<string, unknown>;

  // Unwrap { date, game, content } wrapper if present
  let assignDate: string | undefined;
  const wrapperGame = normalizeGameKey(r.game);
  if (r.content && typeof r.content === "object" && (wrapperGame || r.date)) {
    if (typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) assignDate = r.date;
    r = { ...(r.content as Record<string, unknown>), __game: wrapperGame ?? undefined };
  }
  const hintGame = (r.__game as GameKey | undefined) ?? null;

  // PLANINKA: has size + checkpoints + solution
  if (
    (hintGame === "planinka" || (Array.isArray(r.checkpoints) && Array.isArray(r.solution))) &&
    (r.size || r.checkpoints)
  ) {
    const size = Number(r.size ?? 7);
    const peak = String(r.peak ?? r.peak_name ?? "Vrh");
    const checkpoints = (r.checkpoints as Array<Record<string, unknown>>).map((p) => ({
      n: Number(p.n),
      r: Number(p.r),
      c: Number(p.c),
    }));
    const solution = (r.solution as Array<[number, number]>).map(
      ([a, b]) => [Number(a), Number(b)] as [number, number],
    );
    const blockedSrc = Array.isArray(r.blocked) ? r.blocked : Array.isArray(r.rocks) ? r.rocks : [];
    const blocked = (blockedSrc as Array<[number, number]>).map(
      ([a, b]) => [Number(a), Number(b)] as [number, number],
    );
    const wallsSrc = Array.isArray(r.walls) ? r.walls : Array.isArray(r.barriers) ? r.barriers : [];
    const walls = (wallsSrc as Array<[number, number, number, number]>).map(
      (w) =>
        [Number(w[0]), Number(w[1]), Number(w[2]), Number(w[3])] as [
          number,
          number,
          number,
          number,
        ],
    );
    const difficulty = Number(r.difficulty ?? 3);
    return {
      table: "planinka_events",
      game: "planinka",
      row: {
        name: String(r.name ?? peak),
        size,
        peak,
        difficulty,
        checkpoints,
        solution,
        blocked,
        walls,
      },
      label: `Planinka · ${peak} (${size}×${size}, ${checkpoints.length} postojank, ${blocked.length} skal, ${walls.length} barier)`,
      assignDate,
    };
  }

  // POVEZAVE: has `groups` array
  if (Array.isArray(r.groups)) {
    const groups = (r.groups as Array<Record<string, unknown>>).map((g, i) => ({
      level: typeof g.level === "number" ? g.level : i,
      name: firstNonEmptyText(
        g.category,
        g.kategorija,
        g.name,
        g.theme,
        g.title,
        g.label,
        g.topic,
        g.tema,
      ),
      category: firstNonEmptyText(
        g.category,
        g.kategorija,
        g.name,
        g.theme,
        g.title,
        g.label,
        g.topic,
        g.tema,
      ),
      words: Array.isArray(g.words)
        ? (g.words as string[]).map((w) => String(w).toUpperCase())
        : [],
    }));
    return {
      table: "povezave_events",
      game: "povezave",
      row: { name: String(r.name ?? r.theme ?? "Uvožen event"), groups },
      label: `Povezave · ${groups
        .map((g) => g.name)
        .filter(Boolean)
        .join(", ")}`,
      assignDate,
    };
  }

  // ČASOVNICA: has `items` array with `year`
  if (
    Array.isArray(r.items) &&
    (r.items as unknown[]).every((it) => it && typeof it === "object" && "year" in (it as object))
  ) {
    return {
      table: "casovnica_events",
      game: "casovnica",
      row: {
        theme: String(r.theme ?? "Časovnica"),
        icon: String(r.icon ?? "📅"),
        items: r.items,
      },
      label: `Časovnica · ${String(r.theme ?? "")} (${(r.items as unknown[]).length} dogodkov)`,
      assignDate,
    };
  }

  // VIJUGA: has `rows`/`grid` + `words`
  const gridSource = Array.isArray(r.grid) ? r.grid : Array.isArray(r.rows) ? r.rows : null;
  if (gridSource && Array.isArray(r.words)) {
    const grid = (gridSource as string[]).map((s) => String(s).toUpperCase());
    const words = (r.words as Array<Record<string, unknown>>).map((w) => {
      const pathSrc = Array.isArray(w.path) ? w.path : Array.isArray(w.cells) ? w.cells : [];
      const path = (pathSrc as Array<[number, number]>).map(
        ([a, b]) => [Number(a), Number(b)] as [number, number],
      );
      return { word: String(w.word ?? "").toUpperCase(), path };
    });
    return {
      table: "vijuga_events",
      game: "vijuga",
      row: {
        theme: String(r.theme ?? "Vijuga"),
        icon: String(r.icon ?? "〰️"),
        grid,
        words,
      },
      label: `Vijuga · ${String(r.theme ?? "")} (${grid.length}×${grid[0]?.length ?? 0}, ${words.length} besed)`,
      assignDate,
    };
  }

  return {
    error:
      "Ne prepoznam formata (potrebujem `groups`, `items`, `grid`/`rows`+`words`, `checkpoints`+`solution` ali križanko z `entries`).",
  };
}

interface DetectedCrossword {
  raw: unknown;
  label: string;
}

function detectCrossword(raw: unknown): DetectedCrossword | null {
  if (!raw || typeof raw !== "object") return null;
  const top = raw as Record<string, unknown>;
  const r = (
    top.content && typeof top.content === "object"
      ? { ...(top.content as Record<string, unknown>) }
      : { ...top }
  ) as Record<string, unknown>;
  const variantRaw = String(
    top.variant ?? r.variant ?? top.game ?? r.game ?? r.id ?? top.id ?? "",
  ).toLowerCase();
  const variant = variantRaw.includes("skandi")
    ? "skandi"
    : variantRaw.includes("midi")
      ? "midi"
      : variantRaw.includes("mini")
        ? "mini"
        : null;
  const hasEntries = Array.isArray(r.entries) && r.entries.length > 0;
  const hasGrid = Array.isArray(r.pattern) || Array.isArray(r.solution);
  if (!hasEntries || !hasGrid) return null;
  const rows = Number(r.rows ?? (Array.isArray(r.pattern) ? r.pattern.length : 0));
  const cols = Number(
    r.cols ?? (Array.isArray(r.pattern) ? String((r.pattern as unknown[])[0] ?? "").length : 0),
  );
  const guessed =
    variant ?? (rows <= 5 && cols <= 5 ? "mini" : rows <= 8 && cols <= 8 ? "midi" : "skandi");
  const title = String(r.title ?? top.title ?? "Križanka");
  const date = String(top.date ?? r.date ?? top.publication_date ?? r.publication_date ?? "");
  return {
    raw,
    label: `Križanka ${guessed} · ${title} (${rows}×${cols}, ${(r.entries as unknown[]).length} gesel)${/^\d{4}-\d{2}-\d{2}$/.test(date) ? ` → ${date}` : ""}`,
  };
}

export function UniversalImporter({ onImported }: { onImported: () => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedEvent[]>([]);
  const [crosswords, setCrosswords] = useState<DetectedCrossword[]>([]);
  const [autoAssign, setAutoAssign] = useState(true);

  const importMut = useMutation({
    mutationFn: async ({
      items,
      cross,
    }: {
      items: DetectedEvent[];
      cross: DetectedCrossword[];
    }) => {
      const byTable: Record<EvTable, DetectedEvent[]> = {
        povezave_events: [],
        casovnica_events: [],
        vijuga_events: [],
        planinka_events: [],
      };
      for (const d of items) byTable[d.table].push(d);
      const results: Array<{ table: EvTable; count: number }> = [];
      const assignments: string[] = [];
      for (const [table, group] of Object.entries(byTable) as Array<[EvTable, DetectedEvent[]]>) {
        if (group.length === 0) continue;
        const rows = group.map((g) => g.row);
        const r = await adminBulkImportEvents({ data: { table, rows } });
        results.push({ table, count: r.count });
        for (let i = 0; i < group.length; i++) {
          const g = group[i];
          const insertedId = r.ids?.[i];
          if (!insertedId) continue;
          if (g.assignDate) {
            await adminSetDailyEvent({
              data: { date: g.assignDate, game: g.game, eventId: insertedId },
            });
            assignments.push(`${g.game}→${g.assignDate}`);
          } else if (autoAssign) {
            const res = await adminAutoAssignEvent({ data: { game: g.game, eventId: insertedId } });
            if (res.ok && res.date) assignments.push(`${g.game}→${res.date}`);
          }
        }
      }
      let crossInserted = 0;
      const crossErrors: string[] = [];
      if (cross.length) {
        const res = await adminImportCrosswords({
          data: { json: JSON.stringify(cross.map((c) => c.raw)) },
        });
        crossInserted = res.inserted;
        crossErrors.push(...res.errors);
      }
      return { results, assignments, crossInserted, crossErrors };
    },
    onSuccess: ({ results, assignments, crossInserted, crossErrors }) => {
      const parts = results.map((r) => `${r.table.replace("_events", "")}: ${r.count}`);
      if (crossInserted) parts.push(`križanke: ${crossInserted}`);
      const assignMsg = assignments.length ? ` · dodeljeno: ${assignments.join(", ")}` : "";
      setMsg(`Uvoženo — ${parts.join(", ")}${assignMsg}`);
      if (crossErrors.length) setErr(`Križanke — napake: ${crossErrors.join(" | ")}`);
      setDetected([]);
      setCrosswords([]);
      setText("");
      onImported();
    },
    onError: (e: Error) => setErr(e.message),
  });

  const classify = (arr: unknown[], errors: string[]) => {
    const events: DetectedEvent[] = [];
    const cross: DetectedCrossword[] = [];
    arr.forEach((item, i) => {
      const cw = detectCrossword(item);
      if (cw) {
        cross.push(cw);
        return;
      }
      const r = detectAndNormalize(item);
      if ("error" in r) errors.push(`#${i + 1}: ${r.error}`);
      else events.push(r);
    });
    return { events, cross };
  };

  const parse = (source: string) => {
    setErr(null);
    setMsg(null);
    setDetected([]);
    setCrosswords([]);
    try {
      const parsed = JSON.parse(source);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const errors: string[] = [];
      const { events, cross } = classify(arr, errors);
      if (errors.length && events.length === 0 && cross.length === 0) {
        setErr(errors.join("\n"));
        return;
      }
      if (errors.length) setErr(`Preskočeno ${errors.length}: ${errors.join("; ")}`);
      setDetected(events);
      setCrosswords(cross);
    } catch (e) {
      setErr(`Napačen JSON: ${String(e)}`);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErr(null);
    setMsg(null);
    setDetected([]);
    setCrosswords([]);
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
    if (all.length === 0) {
      setErr(errors.join("\n") || "Ni podatkov.");
      return;
    }
    const { events, cross } = classify(all, errors);
    if (events.length === 0 && cross.length === 0) {
      setErr(errors.join("\n") || "Ni prepoznanih ugank.");
      return;
    }
    if (errors.length) setErr(`Preskočeno: ${errors.join("; ")}`);
    setDetected(events);
    setCrosswords(cross);
  };

  return (
    <section className="rounded-2xl bg-card border border-border p-4 space-y-3">
      <div>
        <h2 className="font-bold">Hitri uvoz uganke</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Naloži <code>.json</code> fajle (vse igre in križanke — mini, midi, skandi). Primer za
          Planinko (z skalami in barierami):{" "}
          <a href="/primeri/planinka-primer.json" download className="underline font-bold">
            planinka-primer.json
          </a>
          . Če je vklopljeno samodejno dodeljevanje, se vsak event dodeli prvemu prostemu
          prihajajočemu dnevu za svojo igro. Če JSON vsebuje <code>date</code>, se dodeli točno temu
          datumu.
        </p>
      </div>

      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={autoAssign}
          onChange={(e) => setAutoAssign(e.target.checked)}
        />
        <span>Samodejno dodeli naslednjim prostim dnem</span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <label className="rounded-full bg-primary text-primary-foreground px-4 py-2 text-xs font-bold cursor-pointer">
          📁 Izberi JSON fajl(e)
          <input
            type="file"
            accept="application/json,.json"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
        <span className="text-xs text-muted-foreground">ali prilepi spodaj</span>
      </div>

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim()) parse(e.target.value);
          else {
            setDetected([]);
            setCrosswords([]);
          }
        }}
        placeholder="Prilepi vsebino .json datoteke (en objekt ali polje objektov)…"
        className="w-full h-40 rounded border border-border bg-background p-2 font-mono text-xs"
      />

      {err && (
        <div className="whitespace-pre-wrap rounded bg-red-50 border border-red-200 text-red-700 text-xs p-2">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-2">
          {msg}
        </div>
      )}

      {(detected.length > 0 || crosswords.length > 0) && (
        <div className="rounded-lg border border-border p-3 space-y-2">
          <div className="text-xs font-bold uppercase text-muted-foreground">
            Zaznano: {detected.length + crosswords.length}
          </div>
          <ul className="text-sm space-y-1 max-h-48 overflow-y-auto">
            {detected.map((d, i) => (
              <li key={`e${i}`} className="flex items-center gap-2">
                <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                  {d.game}
                </span>
                <span className="text-xs">
                  {d.label}
                  {d.assignDate ? ` → ${d.assignDate}` : autoAssign ? " → samodejno" : ""}
                </span>
              </li>
            ))}
            {crosswords.map((c, i) => (
              <li key={`c${i}`} className="flex items-center gap-2">
                <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                  križanka
                </span>
                <span className="text-xs">{c.label}</span>
              </li>
            ))}
          </ul>
          <button
            onClick={() => importMut.mutate({ items: detected, cross: crosswords })}
            disabled={importMut.isPending}
            className="w-full rounded-full bg-primary py-2 text-sm font-bold text-primary-foreground disabled:opacity-40"
          >
            {importMut.isPending
              ? "Uvažam…"
              : `Uvozi ${detected.length + crosswords.length} uganko(-e)`}
          </button>
        </div>
      )}
    </section>
  );
}
