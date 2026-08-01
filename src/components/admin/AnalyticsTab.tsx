/**
 * Združena admin plošča: obiskanost + analitika + statistika + izvoz.
 * Vse številke prihajajo iz strežniških agregacij; nemerjene vrednosti
 * prikazujemo kot "—" in nikoli kot 0.
 */
import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  adminAnalyticsDashboard,
  adminAnalyticsExport,
} from "@/lib/analytics-admin.functions";
import { getPuzzleDate } from "@/lib/time";

type Row = Record<string, unknown>;

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;

function fmt(v: unknown, digits = 0): string {
  const n = num(v);
  if (n === null) return "—";
  return n.toLocaleString("sl-SI", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function pct(v: unknown): string {
  const n = num(v);
  if (n === null) return "—";
  const value = n <= 1 ? n * 100 : n;
  return `${value.toLocaleString("sl-SI", { maximumFractionDigits: 1 })} %`;
}
function dur(ms: unknown): string {
  const n = num(ms);
  if (n === null) return "—";
  const s = Math.round(n / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const EXPORTS: Array<{ kind: string; label: string }> = [
  { kind: "dnevni_pregled", label: "Dnevni pregled" },
  { kind: "naslovnica", label: "Obiskanost naslovnice" },
  { kind: "kartice", label: "Kartice iger" },
  { kind: "igre", label: "Igre (okno)" },
  { kind: "viri", label: "Viri prometa" },
  { kind: "poti", label: "Poti / strani" },
  { kind: "retencija", label: "Retencija" },
  { kind: "tehnicno", label: "Tehnično zdravje" },
  { kind: "kakovost", label: "Kakovost podatkov" },
];

export function AnalyticsTab() {
  const today = getPuzzleDate();
  const [day, setDay] = useState(today);
  const [windowDays, setWindowDays] = useState(28);

  const q = useQuery({
    queryKey: ["analytics-dash", day, windowDays],
    queryFn: () => adminAnalyticsDashboard({ data: { date: day, windowDays } }),
    refetchInterval: 60_000,
  });

  const exportMut = useMutation({
    mutationFn: (kind: string) =>
      adminAnalyticsExport({ data: { kind, from: shift(day, -(windowDays - 1)), to: day } }),
    onSuccess: (res) => {
      const blob = new Blob([res.csv || ""], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (e: Error) => alert(e.message),
  });

  const d = q.data;
  const overview = (d?.overview ?? null) as Row | null;
  const dailyFive = (d?.dailyFive ?? null) as Row | null;
  const realtime = (d?.realtime ?? null) as Row | null;
  const funnel = (d?.funnel ?? null) as Row | null;
  const health = (d?.technicalHealth ?? null) as Row | null;
  const quality = (d?.dataQuality ?? null) as Row | null;
  const homepage = (d?.homepageDaily ?? []) as Row[];
  const cards = (d?.cardPerformance ?? []) as Row[];
  const sources = (d?.sources ?? []) as Row[];
  const routes = (d?.routes ?? []) as Row[];
  const retention = (d?.retention ?? []) as Row[];
  const defs = (d?.metricDefinitions ?? []) as Row[];

  const games = useMemo(() => {
    const raw = (dailyFive?.["games"] ?? dailyFive?.["per_game"] ?? []) as Row[];
    return Array.isArray(raw) ? raw : [];
  }, [dailyFive]);

  return (
    <div className="space-y-4">
      {/* Kontrolna vrstica */}
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-bold">
          Analitični dan (05:00–04:59)
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="mt-1 block rounded-lg border border-border bg-background px-2 py-1 text-sm font-normal"
          />
        </label>
        <label className="text-xs font-bold">
          Okno
          <select
            value={windowDays}
            onChange={(e) => setWindowDays(Number(e.target.value))}
            className="mt-1 block rounded-lg border border-border bg-background px-2 py-1 text-sm font-normal"
          >
            {[7, 14, 28, 90].map((n) => (
              <option key={n} value={n}>
                {n} dni
              </option>
            ))}
          </select>
        </label>
        <div className="ml-auto text-xs text-muted-foreground">
          {q.isFetching ? "Osvežujem…" : `Zdaj aktivnih: ${fmt(realtime?.["active_visitors"])}`}
        </div>
      </div>

      {q.isLoading && <div className="text-sm text-muted-foreground">Nalagam analitiko…</div>}
      {q.error && <div className="text-sm text-destructive">Napaka: {(q.error as Error).message}</div>}

      {/* Obiskanost */}
      <Section title="Obiskanost">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Obiskovalci" value={fmt(overview?.["unique_visitors"])} />
          <Kpi label="Seje" value={fmt(overview?.["sessions"])} />
          <Kpi label="Ogledi strani" value={fmt(overview?.["pageviews"])} />
          <Kpi label="Novi obiskovalci" value={fmt(overview?.["new_visitors"])} />
          <Kpi label="Angažirane seje" value={fmt(overview?.["engaged_sessions"])} />
          <Kpi label="Odboj" value={pct(overview?.["bounce_rate"])} />
          <Kpi label="Mediana aktivnega časa" value={dur(overview?.["median_active_ms"])} />
          <Kpi label="5/5 zaključkov" value={fmt(overview?.["five_of_five"])} />
        </div>
        <Table
          rows={homepage}
          columns={[
            ["analytics_day", "Dan", (v) => String(v ?? "—")],
            ["unique_visitors", "Obisk.", (v) => fmt(v)],
            ["sessions", "Seje", (v) => fmt(v)],
            ["engaged_sessions", "Angaž.", (v) => fmt(v)],
            ["meaningful_starts", "Začetki", (v) => fmt(v)],
            ["first_completions", "Zaključki", (v) => fmt(v)],
            ["five_of_five", "5/5", (v) => fmt(v)],
            ["median_active_ms", "Med. čas", (v) => dur(v)],
          ]}
        />
      </Section>

      {/* Današnjih pet */}
      <Section title="Današnjih pet">
        {games.length === 0 ? (
          <Empty />
        ) : (
          <Table
            rows={games}
            columns={[
              ["game_key", "Igra", (v) => String(v ?? "—")],
              ["puzzle_number", "Št.", (v) => fmt(v)],
              ["starts", "Začetki", (v) => fmt(v)],
              ["completions", "Zaključki", (v) => fmt(v)],
              ["completion_rate", "Delež rešitev", (v) => pct(v)],
              ["no_hint_rate", "Brez namiga", (v) => pct(v)],
              ["median_solve_ms", "Mediana", (v) => dur(v)],
              ["give_up_rate", "Predaje", (v) => pct(v)],
            ]}
          />
        )}
      </Section>

      {/* Lijak in kartice */}
      <Section title="Lijak in izbira iger">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Prikazi kartic" value={fmt(funnel?.["card_impressions"])} />
          <Kpi label="Izbire" value={fmt(funnel?.["game_selections"])} />
          <Kpi label="Začetki" value={fmt(funnel?.["meaningful_starts"])} />
          <Kpi label="Zaključki" value={fmt(funnel?.["completions"])} />
        </div>
        <Table
          rows={cards}
          columns={[
            ["game_key", "Igra", (v) => String(v ?? "—")],
            ["impressions", "Prikazi", (v) => fmt(v)],
            ["selections", "Izbire", (v) => fmt(v)],
            ["ctr", "CTR", (v) => pct(v)],
            ["impression_to_start", "Prikaz→start", (v) => pct(v)],
            ["completions", "Zaključki", (v) => fmt(v)],
            ["avg_position", "Povpr. mesto", (v) => fmt(v, 1)],
          ]}
        />
      </Section>

      <Section title="Viri prometa">
        <Table
          rows={sources}
          columns={[
            ["source", "Vir", (v) => String(v ?? "—")],
            ["medium", "Medij", (v) => String(v ?? "—")],
            ["referrer_domain", "Domena", (v) => String(v ?? "—")],
            ["visitors", "Obisk.", (v) => fmt(v)],
            ["sessions", "Seje", (v) => fmt(v)],
            ["game_starts", "Začetki", (v) => fmt(v)],
            ["completions", "Zaključki", (v) => fmt(v)],
            ["five_of_five", "5/5", (v) => fmt(v)],
          ]}
        />
      </Section>

      <Section title="Strani">
        <Table
          rows={routes}
          columns={[
            ["page_path", "Pot", (v) => String(v ?? "—")],
            ["pageviews", "Ogledi", (v) => fmt(v)],
            ["unique_visitors", "Obisk.", (v) => fmt(v)],
            ["entrances", "Vstopi", (v) => fmt(v)],
            ["exits", "Izstopi", (v) => fmt(v)],
            ["error_rate", "Napake", (v) => pct(v)],
          ]}
        />
      </Section>

      <Section title="Retencija (kohorte)">
        <Table
          rows={retention}
          columns={[
            ["cohort_day", "Kohorta", (v) => String(v ?? "—")],
            ["cohort_size", "Velikost", (v) => fmt(v)],
            ["d1", "D1", (v) => fmt(v)],
            ["d7", "D7", (v) => fmt(v)],
            ["d14", "D14", (v) => fmt(v)],
            ["d30", "D30", (v) => fmt(v)],
          ]}
        />
      </Section>

      <Section title="Tehnično zdravje in kakovost podatkov">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Tehnične napake" value={fmt(health?.["technical_errors"])} />
          <Kpi label="Delež napak" value={pct(health?.["error_rate"])} />
          <Kpi label="Neuspeli zvoki (Odmev)" value={fmt(health?.["audio_failures"])} />
          <Kpi label="Dogodki brez seje" value={fmt(quality?.["events_without_session"])} />
          <Kpi label="Poskusi brez uganke" value={fmt(quality?.["attempts_without_puzzle"])} />
          <Kpi label="Osirotele seje" value={fmt(quality?.["orphan_sessions"])} />
          <Kpi label="Interni promet" value={fmt(quality?.["internal_events"])} />
          <Kpi label="Zadnji dogodek" value={String(quality?.["last_event_at"] ?? "—")} />
        </div>
      </Section>

      {/* Izvoz */}
      <Section title="Izvoz (CSV)">
        <div className="flex flex-wrap gap-2">
          {EXPORTS.map((e) => (
            <button
              key={e.kind}
              onClick={() => exportMut.mutate(e.kind)}
              disabled={exportMut.isPending}
              className="rounded-full border border-border px-3 py-2 text-xs font-bold disabled:opacity-40"
            >
              ⬇ {e.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Izvoz zajema izbrano okno ({shift(day, -(windowDays - 1))} → {day}).
        </p>
      </Section>

      {defs.length > 0 && (
        <Section title="Definicije metrik">
          <ul className="space-y-2 text-xs">
            {defs.map((m, i) => (
              <li key={i} className="rounded-xl border border-border p-3">
                <div className="font-bold">{String(m["label_sl"] ?? m["metric_key"])}</div>
                <div className="text-muted-foreground">{String(m["definition_sl"] ?? "")}</div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide">{title}</h2>
      {children}
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="text-[10px] font-bold uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-extrabold tabular-nums">{value}</div>
    </div>
  );
}

function Empty() {
  return <div className="text-xs text-muted-foreground">Ni izmerjenih podatkov za to obdobje.</div>;
}

function Table({
  rows,
  columns,
}: {
  rows: Row[];
  columns: Array<[string, string, (v: unknown) => string]>;
}) {
  if (!rows || rows.length === 0) return <Empty />;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-muted-foreground">
            {columns.map(([k, label]) => (
              <th key={k} className="whitespace-nowrap px-2 py-1 font-bold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {columns.map(([k, , render]) => (
                <td key={k} className="whitespace-nowrap px-2 py-1 tabular-nums">
                  {render(r[k])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
