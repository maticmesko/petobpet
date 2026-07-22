import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  adminLogin, adminLogout, adminStatus, adminOverview, adminListCalendar,
  adminCoverage, adminGetDaily, adminUpsertDaily, adminDeleteDaily,
  adminListContent, adminUpsertItem, adminDeleteItem, adminBulkImport,
  adminAssignQuotes,
} from "@/lib/admin.functions";
import { getPuzzleDate, formatDuration, formatDateSlovenian } from "@/lib/time";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Top5 ob 5" },
      { name: "description", content: "Administracija dnevnih ugank." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

type Tab = "pregled" | "urnik" | "vsebina" | "misli";

function AdminPage() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  if (status.isLoading) return <div className="p-6 text-sm text-muted-foreground">Preverjam…</div>;
  if (!status.data?.authed) return <LoginForm onLogin={() => status.refetch()} />;
  return <Dashboard onLogout={() => adminLogout().then(() => status.refetch())} />;
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const login = useMutation({
    mutationFn: (password: string) => adminLogin({ data: { password } }),
    onSuccess: (res) => { if (res.ok) onLogin(); else setErr("Napačno geslo."); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <form onSubmit={(e) => { e.preventDefault(); setErr(null); login.mutate(pw); }}
        className="w-full max-w-sm rounded-2xl bg-card border border-border p-6">
        <h1 className="text-xl font-extrabold">Admin</h1>
        <p className="mt-1 text-xs text-muted-foreground">Vnesi geslo za dostop.</p>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)}
          className="mt-4 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          placeholder="Geslo" autoFocus />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        <button type="submit" disabled={login.isPending}
          className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground">
          {login.isPending ? "Prijava…" : "Prijava"}
        </button>
      </form>
    </main>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("pregled");
  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <Link to="/" className="text-xs text-muted-foreground">← Nazaj v aplikacijo</Link>
            <h1 className="mt-1 text-2xl font-extrabold">Top5 ob 5 · Admin</h1>
          </div>
          <button onClick={onLogout} className="text-xs font-bold text-muted-foreground underline">Odjava</button>
        </div>
        <nav className="mt-5 flex gap-1 rounded-full bg-muted p-1 text-xs font-bold">
          {(["pregled","urnik","vsebina","misli"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 rounded-full px-3 py-2 capitalize ${tab===t ? "bg-card shadow" : "text-muted-foreground"}`}>
              {t === "pregled" ? "Pregled" : t === "urnik" ? "Urnik" : t === "vsebina" ? "Vsebina" : "Pozitivne misli"}
            </button>
          ))}
        </nav>
        <div className="mt-5">
          {tab === "pregled" && <TabPregled />}
          {tab === "urnik" && <TabUrnik />}
          {tab === "vsebina" && <TabVsebina />}
          {tab === "misli" && <TabMisli />}
        </div>
      </div>
    </main>
  );
}

/* ============================ PREGLED ============================ */
function TabPregled() {
  const today = getPuzzleDate();
  const [date, setDate] = useState(today);
  const overview = useQuery({ queryKey: ["admin-overview", date], queryFn: () => adminOverview({ data: { date } }) });
  const coverage = useQuery({ queryKey: ["admin-coverage"], queryFn: () => adminCoverage() });

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-card border border-border p-4">
        <h2 className="font-bold">Pokritost vnaprej</h2>
        {coverage.data && (
          <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Zaporedni dnevi od danes" value={String(coverage.data.consecutiveFromToday)} />
            <Stat label="Vseh vnaprej pripravljenih" value={String(coverage.data.totalScheduled)} />
            <Stat label="Zadnji pripravljen dan" value={coverage.data.lastScheduled ?? "—"} />
            <Stat label={`Misli v bazi (min. 365)`} value={`${coverage.data.quotesTotal}`} tone={coverage.data.quotesTotal >= 365 ? "ok" : "warn"} />
          </div>
        )}
      </section>
      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Dnevna statistika</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="rounded border border-border bg-background px-2 py-1 text-xs" />
        </div>
        {overview.data && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Stat label="Igralcev danes" value={String(overview.data.dailyPlayers)} />
              <Stat label="Vseh igralcev" value={String(overview.data.totalPlayers)} />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground text-left">
                  <tr><th className="py-2">Igra</th><th>Poskusi</th><th>Rešeno</th><th>Odnehalo</th><th>Median</th><th>~namigi</th><th>~napake</th></tr>
                </thead>
                <tbody>
                  {Object.entries(overview.data.perGame).map(([g, s]) => (
                    <tr key={g} className="border-t border-border">
                      <td className="py-2 font-bold capitalize">{g}</td>
                      <td>{s.total}</td>
                      <td className="text-emerald-600 font-bold">{s.solved}</td>
                      <td className="text-red-600">{s.gaveUp}</td>
                      <td>{formatDuration(s.medianMs)}</td>
                      <td>{s.avgHints.toFixed(2)}</td>
                      <td>{s.avgMistakes.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" }) {
  const cls = tone === "warn" ? "bg-amber-50 text-amber-900" : tone === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-muted";
  return (
    <div className={`rounded-lg p-3 ${cls}`}>
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="text-xs opacity-80">{label}</div>
    </div>
  );
}

/* ============================ URNIK ============================ */
const GAME_LABELS: Record<string,string> = {
  povezave: "Povezave", casovnica: "Časovnica", vijuga: "Vijuga", flux: "FLUX", planinka: "Planinka",
};

function TabUrnik() {
  const today = getPuzzleDate();
  const [date, setDate] = useState(today);
  const qc = useQueryClient();
  const calendar = useQuery({ queryKey: ["admin-calendar", today], queryFn: () => adminListCalendar({ data: { from: today, days: 60 } }) });
  const daily = useQuery({ queryKey: ["admin-daily", date], queryFn: () => adminGetDaily({ data: { date } }) });

  // Content pickers
  const groups = useQuery({ queryKey: ["opt-groups"], queryFn: () => adminListContent({ data: { table: "connection_groups", limit: 500 } }) });
  const items = useQuery({ queryKey: ["opt-items"], queryFn: () => adminListContent({ data: { table: "timeline_items", limit: 500 } }) });
  const wends = useQuery({ queryKey: ["opt-wend"], queryFn: () => adminListContent({ data: { table: "wend_puzzles", limit: 500 } }) });
  const fluxes = useQuery({ queryKey: ["opt-flux"], queryFn: () => adminListContent({ data: { table: "flux_boards", limit: 500 } }) });
  const zips = useQuery({ queryKey: ["opt-zip"], queryFn: () => adminListContent({ data: { table: "zip_puzzles", limit: 500 } }) });
  const quotes = useQuery({ queryKey: ["opt-quotes"], queryFn: () => adminListContent({ data: { table: "praise_lines", limit: 500 } }) });

  const save = useMutation({
    mutationFn: (patch: Parameters<typeof adminUpsertDaily>[0]["data"]) => adminUpsertDaily({ data: patch }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-daily", date] }); qc.invalidateQueries({ queryKey: ["admin-calendar", today] }); qc.invalidateQueries({ queryKey: ["admin-coverage"] }); },
  });
  const del = useMutation({
    mutationFn: () => adminDeleteDaily({ data: { date } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-daily", date] }); qc.invalidateQueries({ queryKey: ["admin-calendar", today] }); qc.invalidateQueries({ queryKey: ["admin-coverage"] }); },
  });

  const d = daily.data;
  const currentPov: string[] = d?.exists ? (d.daily.povezave_group_ids as string[]) : [];
  const currentTim: string[] = d?.exists ? (d.daily.timeline_item_ids as string[]) : [];
  const currentWend: string | null = d?.exists ? (d.daily.wend_puzzle_id as string) : null;
  const currentFlux: string | null = d?.exists ? (d.daily.flux_board_id as string) : null;
  const currentZip: string | null = d?.exists ? (d.daily.zip_puzzle_id as string) : null;
  const currentQuote: string | null = d?.exists ? ((d.daily.quote_id as string) ?? null) : null;

  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-5">
      {/* Calendar list */}
      <aside className="rounded-2xl bg-card border border-border p-3 max-h-[70vh] overflow-y-auto">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-bold text-sm">Naslednjih 60 dni</h3>
        </div>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="mt-2 w-full rounded border border-border bg-background px-2 py-1 text-xs" />
        <div className="mt-2 space-y-0.5">
          {(calendar.data ?? []).map((r) => {
            const complete = r.povezave_group_ids && r.timeline_item_ids && r.wend_puzzle_id && r.flux_board_id && r.zip_puzzle_id;
            return (
              <button key={r.puzzle_date} onClick={() => setDate(r.puzzle_date)}
                className={`w-full text-left rounded px-2 py-1.5 text-xs flex items-center justify-between ${date===r.puzzle_date ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                <span>{r.puzzle_date}</span>
                <span>{complete ? "✓" : "!"}{r.quote_id ? "💬" : ""}</span>
              </button>
            );
          })}
          {(calendar.data ?? []).length === 0 && <div className="text-xs text-muted-foreground p-2">Ni prihajajočih.</div>}
        </div>
      </aside>

      {/* Editor */}
      <section className="rounded-2xl bg-card border border-border p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="font-bold">{formatDateSlovenian(date)} <span className="text-muted-foreground text-xs">({date})</span></div>
            <div className="text-xs text-muted-foreground">{d?.exists ? "Zapis obstaja" : "Ta dan še nima ugank"}</div>
          </div>
          <div className="flex gap-2">
            {d?.exists && (
              <button onClick={() => { if (confirm("Res izbrišem?")) del.mutate(); }}
                className="rounded-full border border-red-300 text-red-600 px-3 py-1.5 text-xs font-bold">Izbriši dan</button>
            )}
          </div>
        </div>

        {/* Preview buttons */}
        {d?.exists && (
          <div className="grid grid-cols-5 gap-2">
            {(["povezave","casovnica","vijuga","flux","planinka"] as const).map((g) => (
              <Link key={g} to="/admin/preview/$game" params={{ game: g }} search={{ date }}
                className="rounded-lg bg-muted px-2 py-2 text-center text-xs font-bold hover:bg-accent">
                ▶ {GAME_LABELS[g]}
              </Link>
            ))}
          </div>
        )}

        {/* Pickers */}
        <EditorRow label="Povezave (4 skupine)">
          <MultiPicker
            value={currentPov} count={4}
            options={(groups.data ?? []).map((g) => ({ id: g.id, label: `${g.color} · ${g.theme} — ${(g.words as string[]).join(", ")}` }))}
            onChange={(ids) => save.mutate({ date, povezave_group_ids: ids as [string,string,string,string] })}
          />
        </EditorRow>
        <EditorRow label="Časovnica (5 dogodkov)">
          <MultiPicker
            value={currentTim} count={5}
            options={(items.data ?? []).map((i) => ({ id: i.id, label: `${i.year} — ${i.label}` }))}
            onChange={(ids) => save.mutate({ date, timeline_item_ids: ids as [string,string,string,string,string] })}
          />
        </EditorRow>
        <EditorRow label="Vijuga">
          <SinglePicker value={currentWend}
            options={(wends.data ?? []).map((w) => ({ id: w.id, label: `${w.theme} (${w.grid?.length ?? 0} vrstic)` }))}
            onChange={(id) => save.mutate({ date, wend_puzzle_id: id })} />
        </EditorRow>
        <EditorRow label="FLUX">
          <SinglePicker value={currentFlux}
            options={(fluxes.data ?? []).map((f) => ({ id: f.id, label: `${f.size}×${f.size} plošča` }))}
            onChange={(id) => save.mutate({ date, flux_board_id: id })} />
        </EditorRow>
        <EditorRow label="Planinka">
          <SinglePicker value={currentZip}
            options={(zips.data ?? []).map((z) => ({ id: z.id, label: `${z.peak_name} (${z.size}×${z.size})` }))}
            onChange={(id) => save.mutate({ date, zip_puzzle_id: id })} />
        </EditorRow>
        <EditorRow label="Pozitivna misel">
          <SinglePicker value={currentQuote}
            options={(quotes.data ?? []).map((q) => ({ id: q.id, label: (q.text as string).slice(0, 80) }))}
            onChange={(id) => save.mutate({ date, quote_id: id })} allowNull />
        </EditorRow>

        {save.data && !save.data.ok && (
          <div className="rounded-lg bg-amber-50 text-amber-900 p-3 text-sm">
            Za nov dan izberi: {save.data.missing?.join(", ")}
          </div>
        )}
        {save.isPending && <div className="text-xs text-muted-foreground">Shranjujem…</div>}
      </section>
    </div>
  );
}

function EditorRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">{label}</div>
      {children}
    </div>
  );
}

function SinglePicker({ value, options, onChange, allowNull }: {
  value: string | null;
  options: { id: string; label: string }[];
  onChange: (id: string | null) => void;
  allowNull?: boolean;
}) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || (allowNull ? null : ""))}
      className="w-full rounded border border-border bg-background px-2 py-2 text-sm">
      <option value="">{allowNull ? "— brez —" : "— izberi —"}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

function MultiPicker({ value, count, options, onChange }: {
  value: string[]; count: number;
  options: { id: string; label: string }[];
  onChange: (ids: string[]) => void;
}) {
  const [draft, setDraft] = useState<string[]>(value.length === count ? value : Array.from({ length: count }, (_, i) => value[i] ?? ""));
  // Keep draft in sync when value changes
  const key = value.join(",");
  useMemo(() => setDraft(value.length === count ? value : Array.from({ length: count }, (_, i) => value[i] ?? "")), [key, count]);
  return (
    <div className="space-y-1">
      {Array.from({ length: count }).map((_, i) => (
        <select key={i} value={draft[i] ?? ""} onChange={(e) => {
          const next = [...draft]; next[i] = e.target.value; setDraft(next);
        }} className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs">
          <option value="">— izberi —</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      ))}
      <button
        disabled={draft.some((x) => !x) || new Set(draft).size !== count}
        onClick={() => onChange(draft)}
        className="mt-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">
        Uporabi za ta dan
      </button>
    </div>
  );
}

/* ============================ VSEBINA ============================ */
type TableKey = "connection_groups"|"timeline_items"|"wend_puzzles"|"zip_puzzles"|"flux_boards";
const TABLE_LABELS: Record<TableKey,string> = {
  connection_groups: "Povezave — skupine",
  timeline_items: "Časovnica — dogodki",
  wend_puzzles: "Vijuga — mreže",
  zip_puzzles: "Planinka — poti",
  flux_boards: "FLUX — plošče",
};

function TabVsebina() {
  const [table, setTable] = useState<TableKey>("connection_groups");
  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto rounded-full bg-muted p-1 text-xs font-bold">
        {(Object.keys(TABLE_LABELS) as TableKey[]).map((k) => (
          <button key={k} onClick={() => setTable(k)}
            className={`whitespace-nowrap rounded-full px-3 py-2 ${table===k ? "bg-card shadow" : "text-muted-foreground"}`}>
            {TABLE_LABELS[k]}
          </button>
        ))}
      </div>
      <ContentTable table={table} />
    </div>
  );
}

function ContentTable({ table }: { table: TableKey }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const list = useQuery({ queryKey: ["content", table, search], queryFn: () => adminListContent({ data: { table, search: search || undefined } }) });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteItem({ data: { table, id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["content", table] }),
  });
  const upsert = useMutation({
    mutationFn: (row: Record<string, unknown>) => adminUpsertItem({ data: { table, row } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["content", table] }),
  });
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);

  return (
    <div className="rounded-2xl bg-card border border-border p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Iskanje…"
          className="flex-1 min-w-40 rounded border border-border bg-background px-2 py-1.5 text-sm" />
        <button onClick={() => setEditing(emptyRow(table))}
          className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">+ Nov vnos</button>
        <BulkImport table={table} onImported={() => qc.invalidateQueries({ queryKey: ["content", table] })} />
      </div>

      <div className="max-h-[55vh] overflow-y-auto text-sm">
        <table className="w-full">
          <thead className="text-xs text-muted-foreground text-left">
            <tr>{tableHeaders(table).map((h) => <th key={h} className="py-2 pr-2">{h}</th>)}<th></th></tr>
          </thead>
          <tbody>
            {(list.data ?? []).map((row) => (
              <tr key={String(row.id)} className="border-t border-border align-top">
                {tableCells(table, row as unknown as Record<string, unknown>).map((c, i) => <td key={i} className="py-2 pr-2">{c}</td>)}
                <td className="py-2 whitespace-nowrap text-right">
                  <button onClick={() => setEditing(row as unknown as Record<string, unknown>)} className="text-xs font-bold text-primary underline">Uredi</button>
                  <button onClick={() => { if (confirm("Izbrišem?")) del.mutate(String(row.id)); }} className="ml-2 text-xs text-red-600 underline">Izbriši</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.isLoading && <div className="p-3 text-xs text-muted-foreground">Nalagam…</div>}
      </div>

      {editing && (
        <ItemEditor table={table} row={editing} onCancel={() => setEditing(null)}
          onSave={(row) => { upsert.mutate(row); setEditing(null); }} />
      )}
    </div>
  );
}

function emptyRow(table: TableKey): Record<string, unknown> {
  switch (table) {
    case "connection_groups": return { theme: "", color: "yellow", words: ["","","",""], difficulty: 1 };
    case "timeline_items": return { label: "", year: 2000, fact: "", category: "" };
    case "wend_puzzles": return { theme: "", grid: ["","","",""], words: [{ word: "", path: [] }] };
    case "zip_puzzles": return { peak_name: "", size: 7, points: [], solution: [] };
    case "flux_boards": return { size: 5, initial: Array(25).fill(false) };
  }
}
function tableHeaders(table: TableKey): string[] {
  switch (table) {
    case "connection_groups": return ["Tema", "Barva", "Besede"];
    case "timeline_items": return ["Leto", "Dogodek"];
    case "wend_puzzles": return ["Tema", "Vrstic", "Besed"];
    case "zip_puzzles": return ["Vrh", "Velikost", "Postaj"];
    case "flux_boards": return ["Velikost", "Vklopljenih"];
  }
}
function tableCells(table: TableKey, row: Record<string, unknown>): React.ReactNode[] {
  switch (table) {
    case "connection_groups": return [String(row.theme), String(row.color), (row.words as string[]).join(", ")];
    case "timeline_items": return [String(row.year), String(row.label)];
    case "wend_puzzles": return [String(row.theme), String((row.grid as string[]).length), String((row.words as unknown[]).length)];
    case "zip_puzzles": return [String(row.peak_name), String(row.size), String((row.points as unknown[]).length)];
    case "flux_boards": return [`${row.size}×${row.size}`, String((row.initial as boolean[]).filter(Boolean).length)];
  }
}

function ItemEditor({ table, row, onCancel, onSave }: {
  table: TableKey; row: Record<string, unknown>;
  onCancel: () => void; onSave: (row: Record<string, unknown>) => void;
}) {
  const [text, setText] = useState(() => JSON.stringify(row, null, 2));
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">{row.id ? "Uredi zapis" : "Nov zapis"} — {TABLE_LABELS[table]}</h3>
          <button onClick={onCancel} className="text-xs text-muted-foreground">Zapri</button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Uredi kot JSON. Polje <code>id</code> pusti pri urejanju.</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)}
          className="mt-3 w-full h-80 rounded border border-border bg-background p-2 font-mono text-xs" />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        <div className="mt-3 flex gap-2 justify-end">
          <button onClick={onCancel} className="rounded-full border border-border px-4 py-2 text-sm">Prekliči</button>
          <button onClick={() => {
            try {
              const parsed = JSON.parse(text);
              setErr(null); onSave(parsed);
            } catch (e) { setErr(String(e)); }
          }} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Shrani</button>
        </div>
      </div>
    </div>
  );
}

function BulkImport({ table, onImported }: { table: TableKey; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const imp = useMutation({
    mutationFn: (rows: Array<Record<string, unknown>>) => adminBulkImport({ data: { table, rows } }),
    onSuccess: (r) => { setMsg(`Uvoženih: ${r.count}`); onImported(); },
    onError: (e: Error) => setErr(e.message),
  });
  if (!open) return (
    <button onClick={() => setOpen(true)} className="rounded-full border border-border px-3 py-1.5 text-xs font-bold">
      ⬆ Uvozi JSON
    </button>
  );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Uvoz — {TABLE_LABELS[table]}</h3>
          <button onClick={() => setOpen(false)} className="text-xs text-muted-foreground">Zapri</button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Prilepi <b>JSON polje</b> objektov (do 2000). Primer objekta: {previewSample(table)}</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="[ {...}, {...} ]"
          className="mt-3 w-full h-72 rounded border border-border bg-background p-2 font-mono text-xs" />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        {msg && <div className="mt-2 text-xs text-emerald-700">{msg}</div>}
        <div className="mt-3 flex gap-2 justify-end">
          <button onClick={() => setOpen(false)} className="rounded-full border border-border px-4 py-2 text-sm">Prekliči</button>
          <button onClick={() => {
            setErr(null); setMsg(null);
            try {
              const parsed = JSON.parse(text);
              if (!Array.isArray(parsed)) throw new Error("Vnos mora biti JSON polje.");
              imp.mutate(parsed);
            } catch (e) { setErr(String(e)); }
          }} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
            {imp.isPending ? "Uvažam…" : "Uvozi"}
          </button>
        </div>
      </div>
    </div>
  );
}

function previewSample(table: TableKey): string {
  switch (table) {
    case "connection_groups": return `{"theme":"Barve","color":"yellow","words":["a","b","c","d"],"difficulty":1}`;
    case "timeline_items": return `{"label":"Osamosvojitev Slovenije","year":1991,"fact":"..."}`;
    case "wend_puzzles": return `{"theme":"...","grid":["ABCD","EFGH",...],"words":[{"word":"MAK","path":[[0,0],[0,1],[0,2]]}]}`;
    case "zip_puzzles": return `{"peak_name":"Triglav","size":7,"points":[{"r":0,"c":0,"n":1},...],"solution":[[0,0],[1,0],...]}`;
    case "flux_boards": return `{"size":5,"initial":[true,false,...]}`;
  }
}

/* ============================ MISLI ============================ */
function TabMisli() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const list = useQuery({ queryKey: ["quotes", search], queryFn: () => adminListContent({ data: { table: "praise_lines", search: search || undefined, limit: 1000 } }) });
  const [text, setText] = useState("");
  const [doy, setDoy] = useState<string>("");

  const add = useMutation({
    mutationFn: (row: Record<string, unknown>) => adminUpsertItem({ data: { table: "praise_lines", row } }),
    onSuccess: () => { setText(""); setDoy(""); qc.invalidateQueries({ queryKey: ["quotes"] }); qc.invalidateQueries({ queryKey: ["admin-coverage"] }); },
  });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteItem({ data: { table: "praise_lines", id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quotes"] }),
  });
  const bulk = useMutation({
    mutationFn: (lines: string[]) => adminBulkImport({ data: { table: "praise_lines", rows: lines.map((t) => ({ text: t, kind: "quote" })) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quotes"] }),
  });
  const assign = useMutation({
    mutationFn: () => adminAssignQuotes({ data: { from: getPuzzleDate(), days: 365 } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-calendar"] }),
  });

  const rows = list.data ?? [];
  const count = rows.length;
  const hasEnough = count >= 365;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-bold">Pozitivne misli</h2>
            <p className="text-xs text-muted-foreground">Vsak dan mora igralec videti drugačno misel. Priporočamo vsaj 365.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`rounded-full px-3 py-1 text-xs font-bold ${hasEnough ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
              {count} / 365
            </div>
            <button onClick={() => { if (confirm("Dodeli misli naslednjih 365 dni?")) assign.mutate(); }}
              disabled={!hasEnough || assign.isPending}
              className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">
              {assign.isPending ? "Dodeljujem…" : "Auto-dodeli 365 dni"}
            </button>
          </div>
        </div>

        <div className="mt-4 grid md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border p-3">
            <div className="text-xs font-bold uppercase text-muted-foreground">Dodaj eno</div>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Misel…"
              className="mt-2 w-full rounded border border-border bg-background px-2 py-1.5 text-sm" />
            <div className="mt-2 flex gap-2">
              <input value={doy} onChange={(e) => setDoy(e.target.value)} placeholder="dan v letu (neobv.)"
                className="w-40 rounded border border-border bg-background px-2 py-1.5 text-xs" />
              <button onClick={() => add.mutate({ text, kind: "quote", day_of_year: doy ? Number(doy) : null })}
                disabled={!text.trim()}
                className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">Dodaj</button>
            </div>
          </div>
          <BulkQuotesForm onBulk={(lines) => bulk.mutate(lines)} pending={bulk.isPending} />
        </div>
      </section>

      <section className="rounded-2xl bg-card border border-border p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Iskanje po besedilu…"
          className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm" />
        <div className="mt-3 max-h-[55vh] overflow-y-auto">
          <ul className="divide-y divide-border text-sm">
            {rows.map((q) => (
              <li key={String(q.id)} className="py-2 flex items-start justify-between gap-3">
                <div>
                  <div>{String(q.text)}</div>
                  <div className="text-[10px] text-muted-foreground">Dan v letu: {q.day_of_year ?? "—"}</div>
                </div>
                <button onClick={() => { if (confirm("Izbrišem?")) del.mutate(String(q.id)); }}
                  className="text-xs text-red-600 underline">Izbriši</button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function BulkQuotesForm({ onBulk, pending }: { onBulk: (lines: string[]) => void; pending: boolean }) {
  const [text, setText] = useState("");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-xs font-bold uppercase text-muted-foreground">Množičen uvoz (ena misel na vrstico)</div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Vsak dan je nova priložnost.
Zaupaj procesu.
…"
        className="mt-2 w-full h-32 rounded border border-border bg-background p-2 font-mono text-xs" />
      <div className="mt-2 flex items-center justify-between">
        <div className="text-xs text-muted-foreground">{lines.length} misli</div>
        <button onClick={() => onBulk(lines)} disabled={lines.length === 0 || pending}
          className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">
          {pending ? "Uvažam…" : "Uvozi"}
        </button>
      </div>
    </div>
  );
}
