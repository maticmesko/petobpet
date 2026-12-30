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
  adminAnalyticsPlayTimes,
} from "@/lib/analytics-admin.functions";
import { getPuzzleDate } from "@/lib/time";

type Row = Record<string, unknown>;

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v)
    ? v
    : v == null || v === ""
      ? null
      : Number.isFinite(Number(v))
        ? Number(v)
        : null;

function fmt(v: unknown, digits = 0): string {
  const n = num(v);
  if (n === null) return "—";
  return n.toLocaleString("sl-SI", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
function pct(v: unknown): string {
  const n = num(v);
  if (n === null) return "—";
  return `${n.toLocaleString("sl-SI", { maximumFractionDigits: 1 })} %`;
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
  { kind: "tehnicno", label: "Tehnično zdravje" },
  { kind: "kakovost", label: "Kakovost podatkov" },
  { kind: "napake", label: "Dnevnik napak" },
];

export function AnalyticsTab() {
  const today = getPuzzleDate();
  const [day, setDay] = useState(today);
  const [windowDays, setWindowDays] = useState(28);
  const [includeInternal, setIncludeInternal] = useState(false);

  const q = useQuery({
    queryKey: ["analytics-dash", day, windowDays, includeInternal],
    queryFn: () => adminAnalyticsDashboard({ data: { date: day, windowDays, includeInternal } }),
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
  const siteHosts = (d?.siteHosts ?? []) as Row[];
  const errorLog = (d?.errorLog ?? []) as Row[];
  const diag = (d?.diagnostics ?? null) as Row | null;

  const feedback = (d?.feedback ?? []) as Row[];

  /** Ankete za izbrani dan in za celotno okno, ločeno po igri. */
  const feedbackByGame = useMemo(() => {
    const map = new Map<string, { today: Row[]; window: Row[] }>();
    for (const f of feedback) {
      if (f["is_internal"] === true && !includeInternal) continue;
      const key = String(f["game_key"] ?? "");
      const cur = map.get(key) ?? { today: [], window: [] };
      cur.window.push(f);
      if (String(f["edition_date"] ?? "") === day) cur.today.push(f);
      map.set(key, cur);
    }
    return map;
  }, [feedback, day, includeInternal]);

  const games = useMemo(() => {
    const raw = (dailyFive?.["games"] ?? []) as Row[];
    if (!Array.isArray(raw)) return [] as Row[];
    return raw.map((g) => {
      const t = (g["today"] ?? {}) as Row;
      const b = (g["baseline_28d"] ?? {}) as Row;
      const gameKey = String(g["game_key"] ?? "");
      const noHintShare = num(t["no_hint_share_of_completions"]);
      return {
        game_key: gameKey,
        display_name: g["display_name"] ?? gameKey,
        starts: t["starts"],
        completions: t["completions"],
        completion_rate: t["completion_rate"],
        baseline_completion_rate: b["completion_rate"],
        median_active_ms: t["median_active_ms"],
        // Namigi, tri berljive številke
        hint_share_of_completions:
          noHintShare === null ? null : Math.round((100 - noHintShare) * 10) / 10,
        hint_usage_rate: t["hint_usage_rate"],
        avg_hints_per_starter: t["avg_hints_per_starter"],
        total_hints: t["total_hints"],
        abandonment_rate: t["abandonment_rate"],
        feedback: feedbackByGame.get(gameKey) ?? { today: [], window: [] },
      } as Row;
    });
  }, [dailyFive, feedbackByGame]);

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
        <label className="flex items-center gap-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={includeInternal}
            onChange={(e) => setIncludeInternal(e.target.checked)}
            className="h-4 w-4"
          />
          Vključi interni promet (admin/test)
        </label>
        <div className="ml-auto text-xs text-muted-foreground">
          {q.isFetching ? "Osvežujem…" : `Zdaj aktivnih: ${fmt(realtime?.["active_5m"])}`}
        </div>
      </div>

      {diag && num(diag["events_total"]) !== 0 && (
        <div className="rounded-2xl border border-border bg-muted/50 p-4 text-xs leading-relaxed">
          <b>Zajem dogodkov deluje.</b> Ta dan: {fmt(diag["events_total"])} dogodkov, od tega
          internih (admin/test) {fmt(diag["events_internal"])}.
          {includeInternal
            ? " Metrike spodaj štejejo tudi interni (admin/test) promet."
            : " Metrike spodaj štejejo samo produkcijski, ne-interni promet — obiski iz admin brskalnika in iz predogleda (staging) so izključeni. Če je uganko danes reševal admin, vklopi kljukico zgoraj."}
          {Array.isArray(diag["raw"]) && (diag["raw"] as Row[]).length > 0 && (
            <span className="mt-1 block">
              {(diag["raw"] as Row[])
                .map(
                  (r) =>
                    `${String(r["environment"])}${r["is_internal"] ? " (interno)" : ""}: ${fmt(r["events"])}`,
                )
                .join(" · ")}
            </span>
          )}
        </div>
      )}
      {q.isLoading && <div className="text-sm text-muted-foreground">Nalagam analitiko…</div>}
      {q.error && (
        <div className="text-sm text-destructive">Napaka: {(q.error as Error).message}</div>
      )}

      {/* Obiskanost */}
      <Section title="Obiskanost">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Obiskovalci" value={fmt(overview?.["unique_visitors"])} />
          <Kpi label="Seje" value={fmt(overview?.["sessions"])} />
          <Kpi label="Ogledi strani" value={fmt(overview?.["pageviews"])} />
          <Kpi label="Novi obiskovalci" value={fmt(overview?.["new_visitors"])} />
          <Kpi label="Aktivni reševalci" value={fmt(overview?.["active_solvers"])} />
          <Kpi label="Začete igre" value={fmt(overview?.["all_game_starts"])} />
          <Kpi label="Zaključene igre" value={fmt(overview?.["all_game_completions"])} />
          <Kpi label="Nedokončane (v teku)" value={fmt(overview?.["in_progress"])} />
          <Kpi label="Mediana časa / igralca" value={dur(overview?.["median_total_active_ms"])} />
          <Kpi label="Mediana seje" value={dur(overview?.["median_session_active_ms"])} />
          <Kpi label="5/5 zaključkov" value={fmt(overview?.["five_of_five_count"])} />
        </div>
        <Table
          rows={homepage}
          columns={[
            ["analytics_day", "Dan", (v) => String(v ?? "—")],
            ["unique_visitors", "Obisk.", (v) => fmt(v)],
            ["sessions", "Seje", (v) => fmt(v)],
            ["engaged_sessions", "Angaž.", (v) => fmt(v)],
            ["pageviews", "Ogledi", (v) => fmt(v)],
            ["meaningful_starts", "Začetki", (v) => fmt(v)],
            ["completions", "Zaključki", (v) => fmt(v)],
            ["solvers_with_completion", "Reševalci z zaklj.", (v) => fmt(v)],
            ["five_of_five", "5/5", (v) => fmt(v)],
            ["median_active_ms", "Med. čas", (v) => dur(v)],
          ]}
        />
      </Section>

      {/* Današnjih pet */}
      <Section title="Današnjih pet — po igrah">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Vse številke veljajo za izbrani analitični dan ({day}) in ne vključujejo internega prometa
          (razen če je zgoraj vklopljena kljukica). Kjer je poskusov manj kot 5, je odstotek zgolj
          informativen — zato je zapisan tudi vzorec (n).
        </p>
        {games.length === 0 ? (
          <Empty />
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {games.map((g, i) => (
              <GameCardStats key={i} g={g} day={day} windowDays={windowDays} />
            ))}
          </div>
        )}
      </Section>

      {/* Lijak in kartice */}
      <Section title="Lijak in izbira iger">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Ogledi naslovnice" value={fmt(funnel?.["homepage_viewed"])} />
          <Kpi label="Videli kartico" value={fmt(funnel?.["card_seen"])} />
          <Kpi label="Izbrali igro" value={fmt(funnel?.["game_selected"])} />
          <Kpi label="Začeli igro" value={fmt(funnel?.["game_started"])} />
          <Kpi label="1 zaključek" value={fmt(funnel?.["first_completion"])} />
          <Kpi label="3 zaključki" value={fmt(funnel?.["three_completions"])} />
          <Kpi label="5/5" value={fmt(funnel?.["five_of_five"])} />
          <Kpi label="Delili" value={fmt(funnel?.["shared"])} />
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

      <Section title="Spletne strani (od kod pride promet)">
        <p className="mb-1 text-xs text-muted-foreground">
          Domena, na kateri je igralec dejansko igral. Za starejše meritve brez zapisane domene
          sklepamo iz okolja (produkcija = 5ob5.si, predogled = Lovable).
        </p>
        <Table
          rows={siteHosts.map((r) => ({ ...r, site_label: siteLabel(r) }))}
          columns={[
            ["site_label", "Domena", (v) => String(v ?? "—")],
            ["environment", "Okolje", (v) => String(v ?? "—")],

            ["visitors", "Obisk.", (v) => fmt(v)],
            ["sessions", "Seje", (v) => fmt(v)],
            ["pageviews", "Ogledi", (v) => fmt(v)],
            ["game_starts", "Začetki", (v) => fmt(v)],
            ["completions", "Zaključki", (v) => fmt(v)],
            ["five_of_five", "5/5", (v) => fmt(v)],
          ]}
        />
      </Section>

      <Section title="Tehnično zdravje in kakovost podatkov">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Napake v vmesniku" value={fmt(health?.["frontend_errors"])} />
          <Kpi label="Napake API" value={fmt(health?.["api_errors"])} />
          <Kpi label="Napake baze" value={fmt(health?.["database_errors"])} />
          <Kpi label="Neuspela delitev" value={fmt(health?.["share_failed"])} />
          <Kpi label="Prizadeti igralci" value={fmt(health?.["affected_players"])} />
          <Kpi label="Dvojni poskusi" value={fmt(quality?.["duplicate_canonical_attempts"])} />
          <Kpi label="Zaključki brez začetka" value={fmt(quality?.["completions_without_start"])} />
          <Kpi label="Nemogoči časi" value={fmt(quality?.["impossible_times"])} />
          <Kpi label="Zastali poskusi" value={fmt(quality?.["stale_in_progress"])} />
        </div>
      </Section>

      <Section title={`Dnevnik napak in težav (${errorLog.length})`}>
        <p className="mb-2 text-xs text-muted-foreground">
          Vse tehnične napake uporabnikov, zastali in opuščeni poskusi, nemogoči časi in zaključki
          brez izmerjenega časa v izbranem oknu. Prikazan je tudi interni promet, da nič ne uide.
        </p>
        {errorLog.length === 0 ? (
          <Empty />
        ) : (
          <div className="mt-1 max-h-[28rem] overflow-auto rounded-xl border border-border">
            <table className="w-full text-[11px]">
              <thead className="sticky top-0 bg-muted">
                <tr className="text-left text-muted-foreground">
                  {[
                    "Čas",
                    "Vrsta",
                    "Opis",
                    "Igra",
                    "Stran",
                    "Igralec",
                    "Naprava",
                    "Podrobnosti",
                  ].map((h) => (
                    <th key={h} className="whitespace-nowrap px-2 py-1 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {errorLog.map((r, i) => (
                  <tr key={i} className="border-t border-border align-top">
                    <td className="whitespace-nowrap px-2 py-1 tabular-nums">
                      {r["occurred_at"]
                        ? new Date(String(r["occurred_at"])).toLocaleString("sl-SI", {
                            timeZone: "Europe/Ljubljana",
                          })
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1 font-bold">
                      {String(r["kind"] ?? "—")}
                      {r["is_internal"] ? " · interno" : ""}
                    </td>
                    <td className="px-2 py-1">{String(r["label"] ?? "—")}</td>
                    <td className="whitespace-nowrap px-2 py-1">{String(r["game_key"] ?? "—")}</td>
                    <td className="whitespace-nowrap px-2 py-1">{String(r["page_path"] ?? "—")}</td>
                    <td className="whitespace-nowrap px-2 py-1">
                      {String(r["identity_key"] ?? "—").slice(0, 18)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1">
                      {[r["device_category"], r["browser_family"]].filter(Boolean).join(" / ") ||
                        "—"}
                    </td>
                    <td className="max-w-[22rem] px-2 py-1 font-mono text-[10px] text-muted-foreground">
                      {r["detail"] ? JSON.stringify(r["detail"]).slice(0, 260) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <PlayTimes from={shift(day, -(windowDays - 1))} to={day} includeInternal={includeInternal} />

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
    </div>
  );
}

/** Kdaj igrajo: časovna okna dneva in dnevi v tednu (Europe/Ljubljana). */
function PlayTimes({
  from,
  to,
  includeInternal,
}: {
  from: string;
  to: string;
  includeInternal: boolean;
}) {
  const [slot, setSlot] = useState<15 | 30 | 60>(60);
  const q = useQuery({
    queryKey: ["analytics-playtimes", from, to, slot, includeInternal],
    queryFn: () =>
      adminAnalyticsPlayTimes({ data: { from, to, slotMinutes: slot, includeInternal } }),
  });
  const pt = (q.data?.playTimes ?? null) as Row | null;
  const slots = (pt?.["slots"] ?? []) as Row[];
  const weekdays = (pt?.["weekdays"] ?? []) as Row[];
  const [metric, setMetric] = useState<"game_starts" | "sessions" | "pageviews" | "completions">(
    "game_starts",
  );

  const maxSlot = Math.max(1, ...slots.map((r) => num(r[metric]) ?? 0));
  const maxDay = Math.max(1, ...weekdays.map((r) => num(r[metric]) ?? 0));

  const METRICS: Array<[typeof metric, string]> = [
    ["game_starts", "Začetki iger"],
    ["completions", "Zaključki"],
    ["sessions", "Seje (odprtja)"],
    ["pageviews", "Ogledi strani"],
  ];

  return (
    <Section title="Kdaj ljudje igrajo (po urah in dnevih)">
      <p className="mb-2 text-xs text-muted-foreground">
        Lokalni čas Ljubljana, obdobje {from} → {to}. Vrh dneva:{" "}
        <strong>{String(pt?.["peak_slot"] ?? "—")}</strong> · najbolj priljubljen dan:{" "}
        <strong>{String(pt?.["peak_weekday"] ?? "—")}</strong>
      </p>

      <div className="flex flex-wrap gap-2">
        {([15, 30, 60] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSlot(s)}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              slot === s ? "border-foreground bg-foreground text-background" : "border-border"
            }`}
          >
            {s} min
          </button>
        ))}
        <span className="mx-1 w-px bg-border" />
        {METRICS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setMetric(k)}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              metric === k ? "border-foreground bg-foreground text-background" : "border-border"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <p className="mt-3 text-xs text-muted-foreground">Nalagam …</p>
      ) : slots.length === 0 ? (
        <div className="mt-3">
          <Empty />
        </div>
      ) : (
        <>
          <div
            className="mt-4 flex items-end gap-[2px] overflow-x-auto pb-1"
            style={{ height: 180 }}
          >
            {slots.map((r, i) => {
              const v = num(r[metric]) ?? 0;
              return (
                <div
                  key={i}
                  className="flex min-w-[10px] flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="text-[9px] tabular-nums text-muted-foreground">
                    {v > 0 ? v : ""}
                  </span>
                  <div
                    title={`${String(r["slot_label"])} · ${v}`}
                    className="w-full rounded-t bg-foreground/80"
                    style={{ height: `${Math.max(v > 0 ? 3 : 0, (v / maxSlot) * 130)}px` }}
                  />
                  <span className="whitespace-nowrap text-[8px] tabular-nums text-muted-foreground">
                    {slot === 60 || (num(r["slot_min"]) ?? 0) % 60 === 0
                      ? String(r["slot_label"])
                      : ""}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 space-y-1">
            <div className="text-[10px] font-bold uppercase text-muted-foreground">
              Dnevi v tednu
            </div>
            {weekdays.map((r, i) => {
              const v = num(r[metric]) ?? 0;
              return (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="w-20 shrink-0 text-muted-foreground">
                    {String(r["day_label"])}
                  </span>
                  <div className="h-3 flex-1 rounded bg-muted">
                    <div
                      className="h-3 rounded bg-foreground/80"
                      style={{ width: `${(v / maxDay) * 100}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-bold tabular-nums">{fmt(v)}</span>
                </div>
              );
            })}
          </div>

          <Table
            rows={slots}
            columns={[
              ["slot_label", "Okno", (v) => String(v ?? "—")],
              ["sessions", "Seje", (v) => fmt(v)],
              ["visitors", "Obisk.", (v) => fmt(v)],
              ["pageviews", "Ogledi", (v) => fmt(v)],
              ["game_starts", "Začetki", (v) => fmt(v)],
              ["completions", "Zaključki", (v) => fmt(v)],
            ]}
          />
        </>
      )}
    </Section>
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

const DIFF_LABEL: Record<string, string> = {
  too_easy: "prelahka",
  just_right: "ravno prav",
  too_hard: "pretežka",
};
const ENJOY_LABEL: Record<string, string> = { love: "všeč", okay: "v redu", dislike: "ni všeč" };
const REASON_LABEL: Record<string, string> = {
  unclear: "nejasna navodila",
  not_fun: "ni zabavno",
  too_easy: "prelahko",
  too_hard: "pretežko",
  technical: "tehnična težava",
  other: "drugo",
};

function tally(rows: Row[], key: string, labels: Record<string, string>): string {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const v = r[key];
    if (typeof v !== "string" || v === "") continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  if (counts.size === 0) return "—";
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${labels[k] ?? k}: ${n}`)
    .join(" · ");
}

/** Ena igra: uspešnost, namigi (tri jasne definicije) in ankete igralcev. */
function GameCardStats({ g, day, windowDays }: { g: Row; day: string; windowDays: number }) {
  const starts = num(g["starts"]) ?? 0;
  const completions = num(g["completions"]) ?? 0;
  const fb = (g["feedback"] ?? { today: [], window: [] }) as { today: Row[]; window: Row[] };
  const small = starts > 0 && starts < 5;

  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-extrabold">{String(g["display_name"] ?? "—")}</h3>
        <span className="text-[10px] font-bold uppercase text-muted-foreground">
          n = {fmt(starts)} poskusov
          {small ? " · majhen vzorec" : ""}
        </span>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <Line label="Začetki" value={fmt(starts)} />
        <Line label="Zaključki" value={fmt(completions)} />
        <Line label="Delež rešitev" value={pct(g["completion_rate"])} />
        <Line label="28-dnevno povprečje" value={pct(g["baseline_completion_rate"])} />
        <Line label="Mediana časa" value={dur(g["median_active_ms"])} />
        <Line label="Opuščeno" value={pct(g["abandonment_rate"])} />
      </dl>

      <div className="mt-3 rounded-lg bg-muted/50 p-2">
        <div className="text-[10px] font-bold uppercase text-muted-foreground">Namigi</div>
        <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <Line
            label="Zaključki z namigom"
            value={completions === 0 ? "—" : pct(g["hint_share_of_completions"])}
          />
          <Line label="Vsi poskusi z namigom" value={pct(g["hint_usage_rate"])} />
          <Line label="Povpr. namigov / poskus" value={fmt(g["avg_hints_per_starter"], 2)} />
          <Line label="Skupaj razkritih namigov" value={fmt(g["total_hints"])} />
        </dl>
      </div>

      <div className="mt-2 rounded-lg border border-border p-2">
        <div className="text-[10px] font-bold uppercase text-muted-foreground">
          Ankete igralcev (danes {fb.today.length} · zadnjih {windowDays} dni {fb.window.length})
        </div>
        {fb.window.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">Za to igro še ni odgovorov.</p>
        ) : (
          <dl className="mt-1 grid gap-y-1 text-xs">
            <Line
              label={`Težavnost (${day})`}
              value={tally(fb.today, "difficulty_rating", DIFF_LABEL)}
            />
            <Line
              label="Težavnost (okno)"
              value={tally(fb.window, "difficulty_rating", DIFF_LABEL)}
            />
            <Line
              label="Všečnost (okno)"
              value={tally(fb.window, "enjoyment_rating", ENJOY_LABEL)}
            />
            <Line
              label="Prijavljene težave"
              value={tally(fb.window, "issue_report_type", REASON_LABEL)}
            />
          </dl>
        )}
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-bold tabular-nums">{value}</dd>
    </div>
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

/** Berljiva oznaka domene; za starejše meritve brez site_host sklepamo iz okolja. */
function siteLabel(row: Row): string {
  const raw = row["site_host"];
  const host =
    typeof raw === "string"
      ? raw
          .trim()
          .toLowerCase()
          .replace(/^www\./, "")
      : "";
  const env = String(row["environment"] ?? "").toLowerCase();
  if (host && host !== "neznano" && host !== "(neznano)" && host !== "-") {
    if (host === "5ob5.si") return "5ob5.si";
    if (host.includes("id-preview") || host.includes("lovableproject") || host.includes("-dev.")) {
      return "Lovable predogled";
    }
    if (host.includes("lovable.app")) return "Lovable (petobpet.lovable.app)";
    if (host === "localhost" || host === "127.0.0.1") return "Lokalno";
    return host;
  }
  if (env === "production") return "5ob5.si";
  if (env === "staging") return "Lovable predogled";
  if (env === "development") return "Lokalno";
  return "—";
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
