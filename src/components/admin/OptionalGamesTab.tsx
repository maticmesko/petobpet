import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  adminOptionalSettings,
  adminSaveOptionalSetting,
  adminListCrosswords,
  adminImportCrosswords,
  adminDeleteCrossword,
  adminSetCrosswordDate,
} from "@/lib/bonus.functions";
import { getSiteSettings, adminSetArchiveEnabled } from "@/lib/site-settings.functions";

type OptionalKey = "flux" | "mini" | "midi" | "skandi";
type Variant = "mini" | "midi" | "skandi";

const LABEL: Record<OptionalKey, string> = {
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Vikend skandinavka",
};

const WD = [
  { n: 1, l: "Pon" },
  { n: 2, l: "Tor" },
  { n: 3, l: "Sre" },
  { n: 4, l: "Čet" },
  { n: 5, l: "Pet" },
  { n: 6, l: "Sob" },
  { n: 7, l: "Ned" },
];

/** Ena kartica vidnosti za posamezno neobvezno igro. */
export function OptionalVisibilityCard({ gameKey }: { gameKey: OptionalKey }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["optional-settings"], queryFn: () => adminOptionalSettings() });
  const save = useMutation({
    mutationFn: (v: {
      gameKey: OptionalKey;
      isVisible: boolean;
      weekdays: number[];
      dates: string[];
    }) => adminSaveOptionalSetting({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["optional-settings"] }),
    onError: (e: Error) => alert(e.message),
  });
  const s = (q.data?.settings ?? []).find((x) => x.game_key === gameKey);
  if (!s)
    return (
      <div className="text-xs text-muted-foreground">
        {q.isLoading ? "Nalagam nastavitve…" : "Ni nastavitev."}
      </div>
    );
  return (
    <Row
      key={s.game_key}
      gameKey={gameKey}
      isVisible={s.is_visible}
      weekdays={s.weekdays}
      dates={s.dates}
      saving={save.isPending}
      onSave={(v) => save.mutate({ gameKey, ...v })}
    />
  );
}

export { CrosswordSection as CrosswordImportSection };

export function OptionalGamesTab() {
  return (
    <div className="space-y-8">
      <ArchiveSection />
      <VisibilitySection />
      <CrosswordSection />
    </div>
  );
}

/** Vklop/izklop arhiva preteklih izdaj. */
export function ArchiveSection() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["site-settings"], queryFn: () => getSiteSettings() });
  const save = useMutation({
    mutationFn: (enabled: boolean) => adminSetArchiveEnabled({ data: { enabled } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["site-settings"] }),
    onError: (e: Error) => alert(e.message),
  });
  const enabled = q.data?.archiveEnabled ?? true;

  return (
    <section>
      <h2 className="font-bold">Arhiv preteklih izdaj</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Ko je izklopljen, se skrijejo vse povezave na arhiv in pas »Poskusi tudi te«, pretekle
        uganke pa niso dosegljive niti prek neposredne povezave.
      </p>
      <div className="mt-4 flex items-center justify-between gap-4 rounded-[var(--r-sm)] border border-border p-3">
        <div>
          <div className="text-sm font-semibold">{enabled ? "Odprt" : "Zaprt"}</div>
          <div className="text-xs text-muted-foreground">
            {q.isLoading
              ? "Nalagam…"
              : enabled
                ? "Igralci lahko igrajo pretekle izdaje."
                : "Na voljo so samo današnje uganke."}
          </div>
        </div>
        <button
          onClick={() => save.mutate(!enabled)}
          disabled={save.isPending || q.isLoading}
          className="rounded-[var(--r-sm)] border border-foreground px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
        >
          {save.isPending ? "Shranjujem…" : enabled ? "Izklopi arhiv" : "Vklopi arhiv"}
        </button>
      </div>
    </section>
  );
}

function VisibilitySection() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["optional-settings"], queryFn: () => adminOptionalSettings() });
  const save = useMutation({
    mutationFn: (v: {
      gameKey: OptionalKey;
      isVisible: boolean;
      weekdays: number[];
      dates: string[];
    }) => adminSaveOptionalSetting({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["optional-settings"] }),
  });

  const settings = q.data?.settings ?? [];

  return (
    <section>
      <h2 className="font-bold">Neobvezne igre — vidnost</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Izklopi igro, da je uporabniki ne vidijo. Če izbereš dneve v tednu, je igra vidna samo
        takrat. Če dodaš točne datume, ti povozijo dneve v tednu.
      </p>
      <div className="mt-4 space-y-3">
        {settings.map((s) => (
          <Row
            key={s.game_key}
            gameKey={s.game_key as OptionalKey}
            isVisible={s.is_visible}
            weekdays={s.weekdays}
            dates={s.dates}
            saving={save.isPending}
            onSave={(v) => save.mutate({ gameKey: s.game_key as OptionalKey, ...v })}
          />
        ))}
        {q.isLoading && <div className="text-sm text-muted-foreground">Nalagam…</div>}
      </div>
    </section>
  );
}

function Row({
  gameKey,
  isVisible,
  weekdays,
  dates,
  saving,
  onSave,
}: {
  gameKey: OptionalKey;
  isVisible: boolean;
  weekdays: number[];
  dates: string[];
  saving: boolean;
  onSave: (v: { isVisible: boolean; weekdays: number[]; dates: string[] }) => void;
}) {
  const [vis, setVis] = useState(isVisible);
  const [wd, setWd] = useState<number[]>(weekdays);
  const [ds, setDs] = useState(dates.join(", "));

  const dirty =
    vis !== isVisible ||
    wd.join(",") !== weekdays.join(",") ||
    ds.replaceAll(" ", "") !== dates.join(",");

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium">{LABEL[gameKey]}</div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={vis} onChange={(e) => setVis(e.target.checked)} />
          {vis ? "Vidna" : "Skrita"}
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {WD.map((d) => {
          const on = wd.includes(d.n);
          return (
            <button
              key={d.n}
              onClick={() => setWd(on ? wd.filter((x) => x !== d.n) : [...wd, d.n].sort())}
              className={`rounded-full border px-3 py-1 text-xs ${on ? "bg-foreground text-background" : "text-muted-foreground"}`}
            >
              {d.l}
            </button>
          );
        })}
        {wd.length > 0 && (
          <button
            onClick={() => setWd([])}
            className="px-2 text-xs text-muted-foreground underline"
          >
            počisti
          </button>
        )}
      </div>
      <input
        value={ds}
        onChange={(e) => setDs(e.target.value)}
        placeholder="Točni datumi: 2026-08-16, 2026-08-23"
        className="mt-3 w-full rounded border px-2 py-1 text-sm"
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          disabled={!dirty || saving}
          onClick={() =>
            onSave({
              isVisible: vis,
              weekdays: wd,
              dates: ds
                .split(/[,\s]+/)
                .map((x) => x.trim())
                .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)),
            })
          }
          className="rounded-full bg-foreground px-4 py-1.5 text-sm text-background disabled:opacity-40"
        >
          Shrani
        </button>
        <span className="text-xs text-muted-foreground">
          {!vis
            ? "Igra ni na voljo."
            : ds.trim()
              ? "Na voljo samo na navedene datume."
              : wd.length
                ? `Na voljo: ${wd.map((n) => WD.find((d) => d.n === n)?.l).join(", ")}`
                : "Na voljo vsak dan."}
        </span>
      </div>
    </div>
  );
}

const SAMPLE = `[{"date":"2026-08-20","variant":"mini","id":"mini-002","title":"Mini križanka","rows":5,"cols":5,"pattern":["....."],"solution":["STRAN"],"entries":[{"dir":"H","r":0,"c":0,"len":5,"w":"STRAN","clue":"LIST V KNJIGI","num":1}]}]`;

function CrosswordSection({ lockVariant }: { lockVariant?: Variant } = {}) {
  const qc = useQueryClient();
  const [variant, setVariant] = useState<Variant | "">(lockVariant ?? "");
  const [json, setJson] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["crosswords", variant],
    queryFn: () => adminListCrosswords({ data: variant ? { variant } : {} }),
  });

  const imp = useMutation({
    mutationFn: () => adminImportCrosswords({ data: { json } }),
    onSuccess: (res) => {
      setMsg(
        `Uvoženih: ${res.inserted}.${res.errors.length ? ` Napake: ${res.errors.join(" | ")}` : ""}`,
      );
      if (res.inserted) setJson("");
      qc.invalidateQueries({ queryKey: ["crosswords"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminDeleteCrossword({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crosswords"] }),
  });

  const setDate = useMutation({
    mutationFn: (v: { id: string; date: string | null }) => adminSetCrosswordDate({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crosswords"] }),
  });

  const today = new Date().toISOString().slice(0, 10);
  const all = list.data?.items ?? [];
  const [view, setView] = useState<"zaloga" | "prihodnje" | "pretekle">("zaloga");
  const isFuture = (d: string[] | undefined) => (d ?? []).some((x) => x >= today);
  const items = all
    .filter((it) =>
      view === "zaloga"
        ? !it.scheduledDates?.length
        : view === "prihodnje"
          ? isFuture(it.scheduledDates)
          : (it.scheduledDates?.length ?? 0) > 0 && !isFuture(it.scheduledDates),
    )
    .sort((a, b) =>
      view === "zaloga"
        ? 0
        : (a.scheduledDates?.[0] ?? "").localeCompare(b.scheduledDates?.[0] ?? "") *
          (view === "pretekle" ? -1 : 1),
    );
  const counts = {
    zaloga: all.filter((it) => !it.scheduledDates?.length).length,
    prihodnje: all.filter((it) => isFuture(it.scheduledDates)).length,
    pretekle: all.filter(
      (it) => (it.scheduledDates?.length ?? 0) > 0 && !isFuture(it.scheduledDates),
    ).length,
  };

  return (
    <section>
      <h2 className="font-bold">Križanke — uvoz JSON</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Prilepi eno križanko ali polje križank. Vrsto (mini / midi / skandi) prepoznam iz polja{" "}
        <code>variant</code>, <code>id</code> ali velikosti mreže. Datum objave dodaj s poljem{" "}
        <code>date</code> (lahko tudi kasneje spodaj). Brez datuma gre križanka v zalogo.
      </p>
      <textarea
        value={json}
        onChange={(e) => setJson(e.target.value)}
        rows={8}
        placeholder={SAMPLE}
        className="mt-3 w-full rounded border p-2 font-mono text-[11px]"
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          disabled={!json.trim() || imp.isPending}
          onClick={() => {
            setMsg(null);
            imp.mutate();
          }}
          className="rounded-full bg-foreground px-4 py-1.5 text-sm text-background disabled:opacity-40"
        >
          {imp.isPending ? "Uvažam…" : "Uvozi"}
        </button>
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>

      <div className={`mt-6 flex gap-2 text-sm ${lockVariant ? "hidden" : ""}`}>
        {(["", "mini", "midi", "skandi"] as const).map((v) => (
          <button
            key={v || "vse"}
            onClick={() => setVariant(v)}
            className={`rounded-full px-3 py-1.5 ${variant === v ? "bg-card shadow" : "text-muted-foreground"}`}
          >
            {v === "" ? "Vse" : LABEL[v]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-1 text-xs font-bold">
        {(
          [
            ["zaloga", "Zaloga (neuporabljene)"],
            ["prihodnje", "Načrtovane"],
            ["pretekle", "Že objavljene"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setView(k)}
            className={`rounded-full border px-3 py-1.5 ${view === k ? "bg-foreground text-background" : "text-muted-foreground"}`}
          >
            {l} ({counts[k]})
          </button>
        ))}
      </div>
      <div className="mt-3 max-h-[60vh] overflow-y-auto divide-y rounded-lg border bg-card">
        {items.map((it) => (
          <div key={it.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <span className="rounded-full border px-2 py-0.5 text-[11px] uppercase">
              {it.variant}
            </span>
            <span className="font-medium">{it.title}</span>
            <span className="text-xs text-muted-foreground">
              {it.cols}×{it.rows} · {it.entryCount} vnosov {it.slug ? `· ${it.slug}` : ""}
            </span>
            {it.scheduledDates?.length ? (
              <span className="ml-auto text-xs font-bold tabular-nums">
                {it.scheduledDates.join(", ")}
              </span>
            ) : (
              <input
                type="date"
                min="2026-01-01"
                max="2099-12-31"
                defaultValue=""
                onBlur={(e) => {
                  const v = e.target.value;
                  if (/^20\d{2}-\d{2}-\d{2}$/.test(v)) setDate.mutate({ id: it.id, date: v });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
                className="ml-auto rounded border px-2 py-1 text-xs"
                title="Vpiši datum in pritisni Enter"
              />
            )}
            {it.publicationDate && (
              <button
                onClick={() => setDate.mutate({ id: it.id, date: null })}
                className="text-xs text-muted-foreground underline"
              >
                v zalogo
              </button>
            )}
            <button
              onClick={() => {
                if (confirm("Izbrišem križanko?")) del.mutate(it.id);
              }}
              className="text-xs text-destructive underline"
            >
              izbriši
            </button>
          </div>
        ))}
        {!items.length && (
          <div className="p-3 text-sm text-muted-foreground">
            {list.isLoading ? "Nalagam…" : "Ni naloženih križank — uporabljene so privzete."}
          </div>
        )}
      </div>
    </section>
  );
}

export default OptionalGamesTab;
