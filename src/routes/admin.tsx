import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  adminLogin, adminLogout, adminStatus,
  adminOverview, adminCoverage, adminListCalendar,
  adminGetDaily, adminSetDailyEvent, adminSetDailyQuote, adminDeleteDaily, adminCopySchedule,
  adminListEvents, adminUpsertEvent, adminDeleteEvent, adminBulkImportEvents,
  adminListQuotes, adminUpsertQuote, adminDeleteQuote, adminBulkImportQuotes, adminAssignQuotes,
  adminAutoPlanAll,
  type EventRow,
} from "@/lib/admin.functions";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";
import { getPuzzleDate, formatDuration, formatDateSlovenian } from "@/lib/time";
import { CalendarGrid } from "@/components/admin/CalendarGrid";
import { PovezaveEditor } from "@/components/admin/PovezaveEditor";
import { CasovnicaEditor } from "@/components/admin/CasovnicaEditor";
import { VijugaEditor } from "@/components/admin/VijugaEditor";
import { UniversalImporter } from "@/components/admin/UniversalImporter";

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

type Tab = "pregled" | "urnik" | "eventi" | "misli";

function AdminPage() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  if (status.isLoading) return <div className="p-6 text-sm text-muted-foreground">Preverjam…</div>;
  if (!status.data?.authed) return <LoginForm onLogin={() => status.refetch()} />;
  return <Dashboard onLogout={() => adminLogout().finally(() => {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    status.refetch();
  })} />;
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const login = useMutation({
    mutationFn: (password: string) => adminLogin({ data: { password } }),
    onSuccess: (res) => {
      if (res.ok) {
        window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.token);
        onLogin();
      } else {
        setErr("Napačno geslo.");
      }
    },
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
          {(["pregled","urnik","eventi","misli"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 rounded-full px-3 py-2 capitalize ${tab===t ? "bg-card shadow" : "text-muted-foreground"}`}>
              {t === "pregled" ? "Pregled" : t === "urnik" ? "Koledar" : t === "eventi" ? "Eventi" : "Pozitivne misli"}
            </button>
          ))}
        </nav>
        <div className="mt-5">
          {tab === "pregled" && <TabPregled />}
          {tab === "urnik" && <TabUrnik />}
          {tab === "eventi" && <TabEventi />}
          {tab === "misli" && <TabMisli />}
        </div>
      </div>
    </main>
  );
}

/* ============================ PREGLED ============================ */
function TabPregled() {
  const today = getPuzzleDate();
  const qc = useQueryClient();
  const [date, setDate] = useState(today);
  const overview = useQuery({ queryKey: ["admin-overview", date], queryFn: () => adminOverview({ data: { date } }) });
  const coverage = useQuery({ queryKey: ["admin-coverage"], queryFn: () => adminCoverage() });

  const autoPlan = useMutation({
    mutationFn: () => adminAutoPlanAll(),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin-coverage"] });
      qc.invalidateQueries({ queryKey: ["admin-calendar"] });
      const parts = (Object.entries(r.result) as Array<[string, { assigned: number; lastDate: string | null }]>)
        .filter(([, v]) => v.assigned > 0)
        .map(([g, v]) => `${g}: +${v.assigned} (do ${v.lastDate ?? "—"})`);
      alert(
        parts.length
          ? `Avtomatsko planirano:\n${parts.join("\n")}\n\nVse kompletno do: ${r.completeUntil ?? "—"}`
          : "Ni novih ugank za planirati.",
      );
    },
    onError: (e: Error) => alert(e.message),
  });

  const GAME_LABEL: Record<string, string> = {
    povezave: "Povezave", casovnica: "Časovnica", vijuga: "Vijuga", planinka: "Planinka",
  };

  const lowThreshold = 5;
  const anyLow = coverage.data?.games.some((g) => !g.generative && g.unused < lowThreshold) ?? false;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-bold">Baza ugank &amp; pokritost</h2>
            <p className="text-xs text-muted-foreground mt-1">
              FLUX in Planinka se generirata avtomatsko. Za ostale igre je pokritost odvisna od tvojih eventov.
            </p>
          </div>
          <button
            onClick={() => { if (confirm("Vse neuporabljene uganke bom razporedil na naslednje proste dni. Nadaljujem?")) autoPlan.mutate(); }}
            disabled={autoPlan.isPending}
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
          >
            {autoPlan.isPending ? "Planiram…" : "🪄 Avtomatsko planiraj vse"}
          </button>
        </div>

        {coverage.data && (
          <>
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Kompletno pokrito do" value={coverage.data.completeUntil ?? "—"} tone={coverage.data.completeUntil ? "ok" : "warn"} />
              <Stat label="Zaporedni polni dnevi" value={String(coverage.data.consecutiveFromToday)} />
              <Stat label="Zadnji polni dan" value={coverage.data.lastScheduled ?? "—"} />
              <Stat label="Misli v bazi (min. 365)" value={`${coverage.data.quotesTotal}`} tone={coverage.data.quotesTotal >= 365 ? "ok" : "warn"} />
            </div>

            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {coverage.data.games.map((g) => {
                const low = !g.generative && g.unused < lowThreshold;
                const empty = !g.generative && g.total === 0;
                return (
                  <div key={g.game} className={`rounded-xl border p-3 ${empty ? "border-red-300 bg-red-50" : low ? "border-amber-300 bg-amber-50" : "border-border bg-muted/40"}`}>
                    <div className="flex items-center justify-between">
                      <div className="font-bold capitalize">{GAME_LABEL[g.game]}</div>
                      {g.generative && <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">auto-gen</span>}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {g.total} v bazi · {g.used} uporabljenih · <b className={empty ? "text-red-700" : low ? "text-amber-700" : "text-foreground"}>{g.unused} prostih</b>
                    </div>
                    <div className="mt-1 text-xs">
                      Planirano do: <b>{g.scheduledUntil ?? "—"}</b> ({g.scheduledDays} dni)
                    </div>
                    {empty && <div className="mt-1 text-xs font-bold text-red-700">⚠ Baza je prazna — dodaj eventove.</div>}
                    {!empty && low && !g.generative && <div className="mt-1 text-xs font-bold text-amber-800">⚠ Malo neuporabljenih — dopolni bazo.</div>}
                  </div>
                );
              })}
            </div>

            {anyLow && (
              <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs p-2">
                Nekatere baze se bližajo koncu. Naloži nove uganke pod zavihkom <b>Eventi</b>.
              </div>
            )}
          </>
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
              <Stat label="Igralcev ta dan" value={String(overview.data.dailyPlayers)} />
              <Stat label="Vseh igralcev" value={String(overview.data.totalPlayers)} />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground text-left">
                  <tr><th className="py-2">Igra</th><th>Poskusi</th><th>Rešeno</th><th>Odnehalo</th><th>Median</th><th>~namigi</th></tr>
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

/* ============================ KOLEDAR ============================ */
function TabUrnik() {
  const today = getPuzzleDate();
  const qc = useQueryClient();
  const [cursor, setCursor] = useState(today); // any date in the shown month
  const [date, setDate] = useState(today);

  // Fetch a broad calendar range covering the visible month + neighbors.
  const calendar = useQuery({
    queryKey: ["admin-calendar", cursor.slice(0, 7)],
    queryFn: () => {
      const c = new Date(cursor + "T00:00:00");
      const from = new Date(c.getFullYear(), c.getMonth() - 1, 1);
      const iso = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-01`;
      return adminListCalendar({ data: { from: iso, days: 100 } });
    },
  });
  const daily = useQuery({ queryKey: ["admin-daily", date], queryFn: () => adminGetDaily({ data: { date } }) });

  const povEvents = useQuery({ queryKey: ["ev","povezave_events"], queryFn: () => adminListEvents({ data: { table: "povezave_events" } }) });
  const casEvents = useQuery({ queryKey: ["ev","casovnica_events"], queryFn: () => adminListEvents({ data: { table: "casovnica_events" } }) });
  const vijEvents = useQuery({ queryKey: ["ev","vijuga_events"], queryFn: () => adminListEvents({ data: { table: "vijuga_events" } }) });
  const quotes = useQuery({ queryKey: ["quotes-list"], queryFn: () => adminListQuotes({ data: {} }) });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-daily", date] });
    qc.invalidateQueries({ queryKey: ["admin-calendar"] });
    qc.invalidateQueries({ queryKey: ["admin-coverage"] });
  };

  const setEvent = useMutation({
    mutationFn: (v: { game: "povezave"|"casovnica"|"vijuga"; eventId: string | null }) =>
      adminSetDailyEvent({ data: { date, game: v.game, eventId: v.eventId } }),
    onSuccess: invalidateAll,
  });
  const setQuote = useMutation({
    mutationFn: (quoteId: string | null) => adminSetDailyQuote({ data: { date, quoteId } }),
    onSuccess: invalidateAll,
  });
  const del = useMutation({
    mutationFn: () => adminDeleteDaily({ data: { date } }),
    onSuccess: invalidateAll,
  });
  const copyWeek = useMutation({
    mutationFn: () => {
      const base = new Date(date + "T00:00:00");
      const targets = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(base); d.setDate(base.getDate() + i + 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      });
      return adminCopySchedule({ data: { from: date, toDates: targets } });
    },
    onSuccess: (r) => { invalidateAll(); alert(`Kopirano: ${r.copied} dni, preskočeno: ${r.skipped}.`); },
    onError: (e: Error) => alert(e.message),
  });

  const d = daily.data;
  const daily_ = (d?.daily ?? null) as null | { povezave_event_id: string | null; casovnica_event_id: string | null; vijuga_event_id: string | null; quote_id: string | null };
  const currentPov = daily_?.povezave_event_id ?? null;
  const currentCas = daily_?.casovnica_event_id ?? null;
  const currentVij = daily_?.vijuga_event_id ?? null;
  const currentQuote = daily_?.quote_id ?? null;

  const shiftMonth = (delta: number) => {
    const c = new Date(cursor + "T00:00:00");
    c.setMonth(c.getMonth() + delta);
    setCursor(`${c.getFullYear()}-${String(c.getMonth() + 1).padStart(2, "0")}-01`);
  };

  return (
    <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
      <div>
        <CalendarGrid
          cursor={cursor}
          today={today}
          selected={date}
          rows={(calendar.data ?? []) as never}
          onSelect={setDate}
          onPrevMonth={() => shiftMonth(-1)}
          onNextMonth={() => shiftMonth(1)}
        />
        <div className="mt-2 flex justify-between text-xs">
          <button onClick={() => { setCursor(today); setDate(today); }} className="text-muted-foreground underline">Danes</button>
          <button
            onClick={() => { if (confirm(`Kopiram razpored ${date} v naslednjih 7 dni?`)) copyWeek.mutate(); }}
            disabled={!d?.exists || copyWeek.isPending}
            className="text-primary font-bold underline disabled:opacity-40">
            📋 Kopiraj v naslednjih 7 dni
          </button>
        </div>
      </div>

      <section className="rounded-2xl bg-card border border-border p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="font-bold">{formatDateSlovenian(date)} <span className="text-muted-foreground text-xs">({date})</span></div>
            <div className="text-xs text-muted-foreground">{d?.exists ? "Zapis obstaja" : "Ta dan še nima zapisa"}</div>
          </div>
          <div className="flex gap-2">
            {d?.exists && (
              <button onClick={() => { if (confirm("Res izbrišem cel dan?")) del.mutate(); }}
                className="rounded-full border border-red-300 text-red-600 px-3 py-1.5 text-xs font-bold">Izbriši dan</button>
            )}
          </div>
        </div>

        {/* Preview buttons */}
        <div className="grid grid-cols-5 gap-2">
          {(["povezave","casovnica","vijuga","flux","planinka"] as const).map((g) => (
            <Link key={g} to="/admin/preview/$game" params={{ game: g }} search={{ date }}
              className="rounded-lg bg-muted px-2 py-2 text-center text-xs font-bold hover:bg-accent capitalize">
              ▶ {g}
            </Link>
          ))}
        </div>

        <EditorRow label="Povezave — izberi event">
          <SinglePicker value={currentPov}
            options={(povEvents.data ?? []).map((e) => ({ id: e.id, label: e.name ?? "(brez imena)" }))}
            onChange={(id) => setEvent.mutate({ game: "povezave", eventId: id })} allowNull />
        </EditorRow>
        <EditorRow label="Časovnica — izberi event">
          <SinglePicker value={currentCas}
            options={(casEvents.data ?? []).map((e) => ({ id: e.id, label: `${e.icon ?? "📅"} ${e.theme ?? "(brez teme)"}` }))}
            onChange={(id) => setEvent.mutate({ game: "casovnica", eventId: id })} allowNull />
        </EditorRow>
        <EditorRow label="Vijuga — izberi event">
          <SinglePicker value={currentVij}
            options={(vijEvents.data ?? []).map((e) => ({ id: e.id, label: `${e.icon ?? "〰️"} ${e.theme ?? "(brez teme)"} · ${(e.grid ?? []).length} vrstic` }))}
            onChange={(id) => setEvent.mutate({ game: "vijuga", eventId: id })} allowNull />
        </EditorRow>

        <div className="rounded-lg bg-muted/50 border border-dashed border-border p-3 text-xs text-muted-foreground">
          <b>FLUX</b> in <b>Planinka</b> se generirata avtomatsko iz datuma — vedno rešljivi, brez ročnega vnosa.
        </div>

        <EditorRow label="Pozitivna misel">
          <SinglePicker value={currentQuote}
            options={(quotes.data ?? []).map((q) => ({ id: (q as { id: string }).id, label: String((q as { text: string }).text).slice(0, 80) }))}
            onChange={(id) => setQuote.mutate(id)} allowNull />
        </EditorRow>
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

/* ============================ EVENTI ============================ */
type EvTable = "povezave_events" | "casovnica_events" | "vijuga_events" | "planinka_events";
const EV_LABEL: Record<EvTable, string> = {
  povezave_events: "Povezave",
  casovnica_events: "Časovnica",
  vijuga_events: "Vijuga",
  planinka_events: "Planinka",
};


function TabEventi() {
  const qc = useQueryClient();
  const [table, setTable] = useState<EvTable>("povezave_events");
  const autoPlan = useMutation({
    mutationFn: () => adminAutoPlanAll(),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin-coverage"] });
      qc.invalidateQueries({ queryKey: ["admin-calendar"] });
      const parts = (Object.entries(r.result) as Array<[string, { assigned: number; lastDate: string | null }]>)
        .filter(([, v]) => v.assigned > 0)
        .map(([g, v]) => `${g}: +${v.assigned} (do ${v.lastDate ?? "—"})`);
      alert(
        parts.length
          ? `Avtomatsko planirano:\n${parts.join("\n")}\n\nVse kompletno do: ${r.completeUntil ?? "—"}`
          : "Ni novih ugank za planirati.",
      );
    },
    onError: (e: Error) => alert(e.message),
  });
  return (
    <div className="space-y-4">
      <UniversalImporter onImported={() => qc.invalidateQueries({ queryKey: ["ev"] })} />
      <div className="rounded-2xl bg-card border border-border p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="font-bold text-sm">🪄 Avtomatsko planiraj vse uganke</div>
          <div className="text-xs text-muted-foreground">Vsak neuporabljen event se dodeli prvemu prostemu prihajajočemu dnevu za svojo igro — dokler ne zmanjka ugank.</div>
        </div>
        <button
          onClick={() => { if (confirm("Razporedim vse neuporabljene uganke v prihodnost?")) autoPlan.mutate(); }}
          disabled={autoPlan.isPending}
          className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
        >
          {autoPlan.isPending ? "Planiram…" : "Planiraj vse"}
        </button>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-full bg-muted p-1 text-xs font-bold">
        {(Object.keys(EV_LABEL) as EvTable[]).map((k) => (
          <button key={k} onClick={() => setTable(k)}
            className={`whitespace-nowrap rounded-full px-3 py-2 ${table===k ? "bg-card shadow" : "text-muted-foreground"}`}>
            {EV_LABEL[k]}
          </button>
        ))}
      </div>
      <EventTable table={table} />
    </div>
  );
}


function emptyEvent(table: EvTable): Record<string, unknown> {
  switch (table) {
    case "povezave_events":
      return {
        name: "Nov event",
        groups: [
          { level: 0, name: "Rumena", words: ["","","",""] },
          { level: 1, name: "Zelena", words: ["","","",""] },
          { level: 2, name: "Modra", words: ["","","",""] },
          { level: 3, name: "Vijolična", words: ["","","",""] },
        ],
      };
    case "casovnica_events":
      return {
        theme: "Nova tema", icon: "📅",
        items: Array.from({ length: 5 }, () => ({ text: "", year: 2000, yearLabel: "", fact: "" })),
      };
    case "vijuga_events":
      return {
        theme: "Nova tema", icon: "〰️",
        grid: ["ABCD","EFGH","IJKL","MNOP"],
        words: [{ word: "PRIMER", path: [[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]] }],
      };
    case "planinka_events":
      return { name: "Nova planinka", size: 7, peak: "Vrh", checkpoints: [], solution: [] };
  }
}


function eventSummary(table: EvTable, row: EventRow): string {
  switch (table) {
    case "povezave_events":
      return String(row.name ?? "(brez imena)");
    case "casovnica_events":
      return `${row.icon ?? "📅"} ${row.theme ?? "(brez teme)"} · ${(row.items as unknown as unknown[] | undefined)?.length ?? 0} dogodkov`;
    case "vijuga_events":
      return `${row.icon ?? "〰️"} ${row.theme ?? "(brez teme)"} · ${(row.grid ?? []).length} vrstic × ${(row.words as unknown as unknown[] | undefined)?.length ?? 0} besed`;
    case "planinka_events": {
      const r = row as unknown as { peak?: string; size?: number; checkpoints?: unknown[] };
      return `⛰️ ${r.peak ?? "(brez vrha)"} · ${r.size ?? "?"}×${r.size ?? "?"} · ${r.checkpoints?.length ?? 0} točk`;
    }
  }
}

function sampleImport(table: EvTable): string {
  switch (table) {
    case "povezave_events":
      return `[{"name":"Test","groups":[{"level":0,"name":"Vetrovi","words":["BURJA","JUGO","MAESTRAL","TRAMONTANA"]},{"level":1,"name":"Reke","words":["SAVA","DRAVA","SOČA","KRKA"]},{"level":2,"name":"Vrhovi","words":["TRIGLAV","STOL","KRN","PECA"]},{"level":3,"name":"Jezera","words":["BLED","BOHINJ","CERKNICA","VELENJE"]}]}]`;
    case "casovnica_events":
      return `[{"theme":"Slovenska zgodovina","icon":"🇸🇮","items":[{"text":"Zdravljica","year":1844,"yearLabel":"1844","fact":"..."}, ...]}]`;

    case "vijuga_events":
      return `[{"theme":"Živali","icon":"🦌","grid":["MEDVED","OLKALI","..."],"words":[{"word":"MEDVED","path":[[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]]}, ...]}]`;
    case "planinka_events":
      return `[{"name":"Triglav","size":7,"peak":"Triglav","checkpoints":[{"n":1,"r":0,"c":0}],"solution":[[0,0]]}]`;
  }
}


function EventTable({ table }: { table: EvTable }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const list = useQuery({
    queryKey: ["ev", table, search],
    queryFn: () => adminListEvents({ data: { table, search: search || undefined } }),
  });
  const upsert = useMutation({
    mutationFn: (row: Record<string, unknown>) => adminUpsertEvent({ data: { table, row } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["ev", table] }); qc.invalidateQueries({ queryKey: ["ev"] }); },
  });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteEvent({ data: { table, id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ev", table] }),
  });
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);

  return (
    <div className="rounded-2xl bg-card border border-border p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Iskanje…"
          className="flex-1 min-w-40 rounded border border-border bg-background px-2 py-1.5 text-sm" />
        <button onClick={() => setEditing(emptyEvent(table))}
          className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">+ Nov event</button>
        <BulkImportBtn table={table} onImported={() => qc.invalidateQueries({ queryKey: ["ev", table] })} />
      </div>

      <div className="max-h-[55vh] overflow-y-auto text-sm">
        <ul className="divide-y divide-border">
          {(list.data ?? []).map((row) => {
            const used = (row as unknown as { usedOn?: string[] }).usedOn ?? [];
            const today = new Date(); today.setHours(0,0,0,0);
            const future = used.filter((d) => new Date(d + "T00:00:00") >= today);
            const past = used.filter((d) => new Date(d + "T00:00:00") < today);
            return (
              <li key={row.id} className="py-2 flex items-start justify-between gap-3">
                <div className="text-sm flex-1 min-w-0">
                  <div>{eventSummary(table, row)}</div>
                  <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                    {used.length === 0 && (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-bold text-muted-foreground">Neuporabljen</span>
                    )}
                    {future.map((d) => (
                      <span key={d} className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-bold">📅 {d}</span>
                    ))}
                    {past.map((d) => (
                      <span key={d} className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">✓ {d}</span>
                    ))}
                  </div>
                </div>
                <div className="whitespace-nowrap">
                  <button onClick={() => setEditing(row as unknown as Record<string, unknown>)} className="text-xs font-bold text-primary underline">Uredi</button>
                  <button onClick={() => { if (confirm("Izbrišem?")) del.mutate(row.id); }} className="ml-2 text-xs text-red-600 underline">Izbriši</button>
                </div>
              </li>
            );
          })}

        </ul>
        {list.isLoading && <div className="p-3 text-xs text-muted-foreground">Nalagam…</div>}
        {!list.isLoading && (list.data ?? []).length === 0 && <div className="p-3 text-xs text-muted-foreground">Ni eventov. Dodaj prvega.</div>}
      </div>

      {editing && (
        <EventEditor table={table} row={editing} onCancel={() => setEditing(null)}
          onSave={(row) => { upsert.mutate(row); setEditing(null); }} />
      )}
    </div>
  );
}

function EventEditor({ table, row, onCancel, onSave }: {
  table: EvTable; row: Record<string, unknown>;
  onCancel: () => void; onSave: (row: Record<string, unknown>) => void;
}) {
  if (table === "povezave_events") return <PovezaveEditor initial={row} onSave={onSave} onCancel={onCancel} />;
  if (table === "casovnica_events") return <CasovnicaEditor initial={row} onSave={onSave} onCancel={onCancel} />;
  return <VijugaEditor initial={row} onSave={onSave} onCancel={onCancel} />;
}

function BulkImportBtn({ table, onImported }: { table: EvTable; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const imp = useMutation({
    mutationFn: (rows: Array<Record<string, unknown>>) => adminBulkImportEvents({ data: { table, rows } }),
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
          <h3 className="font-bold">Uvoz eventov — {EV_LABEL[table]}</h3>
          <button onClick={() => setOpen(false)} className="text-xs text-muted-foreground">Zapri</button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Prilepi JSON polje. Primer: <code className="break-all text-[10px]">{sampleImport(table)}</code></p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="[ {...}, {...} ]"
          className="mt-3 w-full h-72 rounded border border-border bg-background p-2 font-mono text-xs" />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        {msg && <div className="mt-2 text-xs text-emerald-700">{msg}</div>}
        <div className="mt-3 flex gap-2 justify-end">
          <button onClick={() => setOpen(false)} className="rounded-full border border-border px-4 py-2 text-sm">Prekliči</button>
          <button onClick={() => {
            setErr(null); setMsg(null);
            try {
              const p = JSON.parse(text);
              if (!Array.isArray(p)) throw new Error("Vnos mora biti JSON polje.");
              imp.mutate(p);
            } catch (e) { setErr(String(e)); }
          }} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
            {imp.isPending ? "Uvažam…" : "Uvozi"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================ MISLI ============================ */
function TabMisli() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const list = useQuery({ queryKey: ["quotes", search], queryFn: () => adminListQuotes({ data: { search: search || undefined } }) });
  const [text, setText] = useState("");
  const [doy, setDoy] = useState<string>("");

  const add = useMutation({
    mutationFn: (row: Record<string, unknown>) => adminUpsertQuote({ data: { row } }),
    onSuccess: () => { setText(""); setDoy(""); qc.invalidateQueries({ queryKey: ["quotes"] }); qc.invalidateQueries({ queryKey: ["admin-coverage"] }); },
  });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteQuote({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quotes"] }),
  });
  const bulk = useMutation({
    mutationFn: (lines: string[]) => adminBulkImportQuotes({ data: { lines } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quotes"] }),
  });
  const assign = useMutation({
    mutationFn: () => adminAssignQuotes({ data: { from: getPuzzleDate(), days: 365 } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-calendar"] }),
  });

  const rows = (list.data ?? []) as unknown as Array<{ id: string; text: string; day_of_year: number | null }>;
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
              <li key={q.id} className="py-2 flex items-start justify-between gap-3">
                <div>
                  <div>{q.text}</div>
                  <div className="text-[10px] text-muted-foreground">Dan v letu: {q.day_of_year ?? "—"}</div>
                </div>
                <button onClick={() => { if (confirm("Izbrišem?")) del.mutate(q.id); }}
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
  const lines = useMemo(() => text.split("\n").map((l) => l.trim()).filter(Boolean), [text]);
  useEffect(() => {}, []);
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
