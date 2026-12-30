import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  adminLogout,
  adminOverview,
  adminCoverage,
  adminListCalendar,
  adminGetDaily,
  adminSetDailyEvent,
  adminSetDailyEditor,
  adminDeleteDaily,
  adminListEvents,
  adminUpsertEvent,
  adminDeleteEvent,
  adminBulkImportEvents,
  adminAutoPlanAll,
  adminAutoAssignEvent,
  adminListEditorialNotes,
  adminUpsertEditorialNote,
  adminDeleteEditorialNote,
  adminBulkImportEditorialNotes,
  adminGetDailySong,
  adminSetDailySong,
  adminDeleteDailySong,
  adminSetSongClipStart,
  adminListArchive,
  adminSetArchiveTitle,
  adminAuditSchedule,
  adminSendTestEmail,
  adminSetPlaninkaDayDifficulty,
  adminUpdateFluxDay,
  adminFluxMonth,
  adminPlaninkaMonth,
  type EventRow,
} from "@/lib/admin.functions";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";
import { getPuzzleDate, formatDuration, formatDateSlovenian } from "@/lib/time";
import { CalendarGrid } from "@/components/admin/CalendarGrid";
import { PovezaveEditor } from "@/components/admin/PovezaveEditor";
import { CasovnicaEditor } from "@/components/admin/CasovnicaEditor";
import { VijugaEditor } from "@/components/admin/VijugaEditor";
import { PlaninkaMonthPlanner } from "@/components/admin/PlaninkaMonthPlanner";

import { PlaninkaEditor } from "@/components/admin/PlaninkaEditor";
import { UniversalImporter } from "@/components/admin/UniversalImporter";
import { AnalyticsTab } from "@/components/admin/AnalyticsTab";
import { AvailabilityTab } from "@/components/admin/AvailabilityTab";
import { ExtraPuzzlesTab } from "@/components/admin/ExtraPuzzlesTab";
import { ExtraSummary } from "@/components/admin/ExtraSummary";
import { PromoTab } from "@/components/admin/PromoTab";
import { ShelvesTab } from "@/components/admin/ShelvesTab";
import { EditorialQueueTab } from "@/components/admin/EditorialQueueTab";
import EmailTab from "@/components/admin/EmailTab";
import MessagesTab from "@/components/admin/MessagesTab";
import SocialStudioTab from "@/components/admin/SocialStudioTab";
import {
  OptionalVisibilityCard,
  CrosswordImportSection,
} from "@/components/admin/OptionalGamesTab";
import { FluxMonthPlanner } from "@/components/admin/FluxMonthPlanner";
import { CrosswordPlanner } from "@/components/admin/CrosswordPlanner";
import {
  adminCrosswordMonth,
  adminListCrosswords,
  adminSetCrosswordDate,
} from "@/lib/bonus.functions";
import { DailyVisualsSection } from "@/components/admin/DailyVisualsSection";
import { SongClipPicker } from "@/components/admin/SongClipPicker";
import { AdminShell, type AdminNavGroup } from "@/components/admin/AdminShell";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin nadzorna plošča — Top5ob5" },
      {
        name: "description",
        content: "Urejanje dnevnih ugank, eventov, urnika in pozitivnih misli za Top5ob5.",
      },
      { property: "og:title", content: "Admin nadzorna plošča — Top5ob5" },
      {
        property: "og:description",
        content: "Urejanje dnevnih ugank, eventov, urnika in pozitivnih misli za Top5ob5.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminIndexPage,
});

type Tab =
  | "pregled"
  | "cakalnica"
  | "urnik"
  | "uganke"
  | "zbirke"
  | "vidnost"
  | "ponudbe"
  | "analitika"
  | "komunikacija"
  | "social";

const NAV_GROUPS: AdminNavGroup<Tab>[] = [
  {
    label: "Uredništvo",
    items: [
      {
        id: "pregled",
        label: "Pregled",
        description: "Pokritost baze, dnevna statistika in opozorila.",
        icon: "dashboard",
      },
      {
        id: "cakalnica",
        label: "Tedenski uvoz",
        description:
          "Uredniška čakalnica: predlogi iz uvoza, potrditve in odprta opravila po dnevih.",
        icon: "queue",
      },
      {
        id: "urnik",
        label: "Koledar",
        description: "Načrtovanje ugank po dnevih in urejanje dneva.",
        icon: "calendar",
      },
      {
        id: "uganke",
        label: "Uganke",
        description: "Uvoz vsebine, eventi, dodatne uganke in arhiv.",
        icon: "puzzle",
      },
      {
        id: "zbirke",
        label: "Police & zbirke",
        description: "Zbirke ugank za police na naslovnici in imena ugank.",
        icon: "shelves",
      },
    ],
  },
  {
    label: "Nadzor",
    items: [
      {
        id: "vidnost",
        label: "Vidnost",
        description: "Izklop posamezne uganke ali cele igre.",
        icon: "visibility",
      },
      {
        id: "ponudbe",
        label: "Ponudbe & akcije",
        description: "Naročnina, akcije, cene, božični način in dostop do iger.",
        icon: "promo",
      },
      {
        id: "analitika",
        label: "Analitika",
        description: "Obisk, uspešnost reševanja in ankete.",
        icon: "analytics",
      },
    ],
  },
  {
    label: "Stik z igralci",
    items: [
      {
        id: "social",
        label: "Social Studio",
        description: "Vizuali za Instagram in Facebook ter besedila objav.",
        icon: "social",
      },
      {
        id: "komunikacija",
        label: "Komunikacija",
        description: "Sporočila igralcev, e-pošta in misli dneva.",
        icon: "messages",
      },
    ],
  },
];

function AdminIndexPage() {
  const navigate = useNavigate({ from: "/admin/" });
  return (
    <Dashboard
      onLogout={() =>
        adminLogout().finally(() => {
          window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
          navigate({ to: "/admin" });
        })
      }
    />
  );
}

function SubTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ id: T; label: string }>;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg border border-[color:var(--admin-line)] bg-[color:var(--admin-surface)] p-1 text-[12px] font-semibold">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 ${value === o.id ? "bg-[color-mix(in_oklab,var(--admin-accent)_12%,transparent)] text-[var(--admin-accent)]" : "text-[color:var(--admin-muted)]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function TabUganke() {
  const [sub, setSub] = useState<"eventi" | "dodatne" | "arhiv">("eventi");
  return (
    <div className="space-y-4">
      <SubTabs
        value={sub}
        onChange={setSub}
        options={[
          { id: "eventi", label: "Uvoz & eventi" },
          { id: "dodatne", label: "Dodatne uganke" },
          { id: "arhiv", label: "Arhiv" },
        ]}
      />
      {sub === "eventi" && <TabEventi />}
      {sub === "dodatne" && <ExtraPuzzlesTab />}
      {sub === "arhiv" && <TabArhiv />}
    </div>
  );
}

function TabKomunikacija() {
  const [sub, setSub] = useState<"sporočila" | "epošta" | "misli">("sporočila");
  return (
    <div className="space-y-4">
      <SubTabs
        value={sub}
        onChange={setSub}
        options={[
          { id: "sporočila", label: "Sporočila" },
          { id: "epošta", label: "E-pošta" },
        ]}
      />
      {sub === "sporočila" && <MessagesTab />}
      {sub === "epošta" && <EmailTab />}
    </div>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("pregled");
  const [jumpDate, setJumpDate] = useState<string | null>(null);
  return (
    <AdminShell groups={NAV_GROUPS} active={tab} onSelect={setTab} onLogout={onLogout}>
      {tab === "pregled" && <TabPregled />}
      {tab === "cakalnica" && (
        <EditorialQueueTab
          onOpenDay={(d) => {
            setJumpDate(d);
            setTab("urnik");
          }}
          onOpenPuzzles={() => setTab("uganke")}
        />
      )}
      {tab === "urnik" && <TabUrnik {...(jumpDate ? { initialDate: jumpDate } : {})} />}
      {tab === "uganke" && <TabUganke />}
      {tab === "vidnost" && <AvailabilityTab />}
      {tab === "ponudbe" && <PromoTab />}
      {tab === "zbirke" && <ShelvesTab />}
      {tab === "analitika" && (
        <div className="space-y-10">
          <AnalyticsTab />
          <ExtraSummary />
        </div>
      )}
      {tab === "social" && <SocialStudioTab />}
      {tab === "komunikacija" && <TabKomunikacija />}
    </AdminShell>
  );
}

const ALL_GAME_LABEL: Record<string, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  odmev: "Odmev",
  planinka: "Planinka",
  preklop: "Preklop",
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Velika skandinavka",
};
const OPTIONAL_GAMES: string[] = ["preklop", "flux", "mini", "midi", "skandi"];

/* ============================ PREGLED ============================ */
function TabPregled() {
  const today = getPuzzleDate();
  const qc = useQueryClient();
  const [date, setDate] = useState(today);
  const overview = useQuery({
    queryKey: ["admin-overview", date],
    queryFn: () => adminOverview({ data: { date } }),
  });
  const coverage = useQuery({ queryKey: ["admin-coverage"], queryFn: () => adminCoverage() });
  const audit = useQuery({
    queryKey: ["admin-audit-schedule"],
    queryFn: () => adminAuditSchedule(),
    refetchOnWindowFocus: false,
  });

  const autoPlan = useMutation({
    mutationFn: () => adminAutoPlanAll(),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin-coverage"] });
      qc.invalidateQueries({ queryKey: ["admin-calendar"] });
      const parts = (
        [...Object.entries(r.result), ...Object.entries(r.optionalResult ?? {})] as Array<
          [string, { assigned: number; lastDate: string | null }]
        >
      )
        .filter(([, v]) => v.assigned > 0)
        .map(([g, v]) => `${ALL_GAME_LABEL[g] ?? g}: +${v.assigned} (do ${v.lastDate ?? "—"})`);
      alert(
        parts.length
          ? `Avtomatsko planirano:\n${parts.join("\n")}\n\nVse kompletno do: ${r.completeUntil ?? "—"}`
          : "Ni novih ugank za planirati.",
      );
    },
    onError: (e: Error) => alert(e.message),
  });

  const GAME_LABEL = ALL_GAME_LABEL;

  const lowThreshold = 5;
  const anyLow =
    coverage.data?.games.some((g) => !g.generative && g.unused < lowThreshold) ?? false;

  return (
    <div className="space-y-5">
      <TestEmailCard />

      {audit.data && audit.data.violations.length > 0 ? (
        <section className="rounded-2xl border-2 border-red-500 bg-red-50 text-red-900 p-4 text-sm">
          <div className="font-extrabold uppercase tracking-wide text-xs mb-2">
            ⚠︎ Napaka: podvojene uganke ({audit.data.violations.length})
          </div>
          <ul className="space-y-1 font-mono text-xs">
            {audit.data.violations.slice(0, 20).map((v, i) => (
              <li key={i}>
                <b>{GAME_LABEL[v.game] ?? v.game}</b> · {v.eventId.slice(0, 8)}… ·{" "}
                {v.dates.join(", ")}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            Ročno popravite v koledarju — vsaka uganka se sme pojaviti samo enkrat.
          </p>
        </section>
      ) : null}
      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-bold">Baza ugank &amp; pokritost</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Planinka je generativna (potrebuje event za ime vrha + težavnost). Odmev potrebuje
              izbrano pesem dneva.
            </p>
          </div>
          <button
            onClick={() => {
              if (
                confirm(
                  "Vse neuporabljene uganke bom razporedil na naslednje proste dni. Nadaljujem?",
                )
              )
                autoPlan.mutate();
            }}
            disabled={autoPlan.isPending}
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
          >
            {autoPlan.isPending ? "Planiram…" : "🪄 Avtomatsko planiraj vse"}
          </button>
        </div>

        {coverage.data && (
          <>
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat
                label="Kompletno pokrito do"
                value={coverage.data.completeUntil ?? "—"}
                tone={coverage.data.completeUntil ? "ok" : "warn"}
              />
              <Stat
                label="Zaporedni polni dnevi"
                value={String(coverage.data.consecutiveFromToday)}
              />
              <Stat label="Zadnji polni dan" value={coverage.data.lastScheduled ?? "—"} />
              <Stat
                label="Misli v bazi (min. 365)"
                value={`${coverage.data.quotesTotal} / 365`}
                tone={coverage.data.quotesTotal >= 365 ? "ok" : "warn"}
              />
            </div>

            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {coverage.data.games.map((g) => {
                const low = !g.generative && g.unused < lowThreshold;
                const empty = !g.generative && g.total === 0;
                return (
                  <div
                    key={g.game}
                    className={`rounded-xl border p-3 ${empty ? "border-red-300 bg-red-50" : low ? "border-amber-300 bg-amber-50" : "border-border bg-muted/40"}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold capitalize">{GAME_LABEL[g.game]}</div>
                      {g.generative && (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                          auto-gen
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {g.total} v bazi · {g.used} uporabljenih ·{" "}
                      <b
                        className={
                          empty ? "text-red-700" : low ? "text-amber-700" : "text-foreground"
                        }
                      >
                        {g.unused} prostih
                      </b>
                    </div>
                    <div className="mt-1 text-xs">
                      Planirano do: <b>{g.scheduledUntil ?? "—"}</b> ({g.scheduledDays} dni)
                    </div>
                    {empty && (
                      <div className="mt-1 text-xs font-bold text-red-700">
                        ⚠ Baza je prazna — dodaj eventove.
                      </div>
                    )}
                    {!empty && low && !g.generative && (
                      <div className="mt-1 text-xs font-bold text-amber-800">
                        ⚠ Malo neuporabljenih — dopolni bazo.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {coverage.data.optional && (
              <div className="mt-5">
                <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Neobvezne igre (ne štejejo v peterček)
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  {coverage.data.optional.map((g) => (
                    <div key={g.game} className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center justify-between">
                        <div className="font-bold">{ALL_GAME_LABEL[g.game] ?? g.game}</div>
                        {g.generative && (
                          <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                            auto-gen
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {g.total} v bazi · {g.used} uporabljenih ·{" "}
                        <b className="text-foreground">{g.unused} prostih</b>
                      </div>
                      <div className="mt-1 text-xs">
                        Planirano do: <b>{g.scheduledUntil ?? "—"}</b> ({g.scheduledDays} dni)
                      </div>
                      {!g.generative && g.total === 0 && (
                        <div className="mt-1 text-xs font-bold text-amber-800">
                          ⚠ Ni naloženih ugank.
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {anyLow && (
              <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs p-2">
                Nekatere baze se bližajo koncu. Naloži nove uganke pod zavihkom <b>Uganke</b>.
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Dnevna statistika</h2>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded border border-border bg-background px-2 py-1 text-xs"
          />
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
                  <tr>
                    <th className="py-2">Igra</th>
                    <th>Poskusi</th>
                    <th>Rešeno</th>
                    <th>Rešitev</th>
                    <th>Median</th>
                    <th>~namigi</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(overview.data.perGame).map(([g, s]) => (
                    <tr
                      key={g}
                      className={`border-t border-border ${OPTIONAL_GAMES.includes(g) ? "text-muted-foreground" : ""}`}
                    >
                      <td className="py-2 font-bold">{ALL_GAME_LABEL[g] ?? g}</td>
                      {s.measured ? (
                        <>
                          <td>{s.total}</td>
                          <td className="text-emerald-600 font-bold">{s.solved}</td>
                          <td className="text-red-600">{s.gaveUp}</td>
                          <td>{formatDuration(s.medianMs)}</td>
                          <td>{s.avgHints.toFixed(2)}</td>
                        </>
                      ) : (
                        <td colSpan={5} className="text-xs italic">
                          ni merjeno
                        </td>
                      )}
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
  const cls =
    tone === "warn"
      ? "bg-amber-50 text-amber-900"
      : tone === "ok"
        ? "bg-emerald-50 text-emerald-900"
        : "bg-muted";
  return (
    <div className={`rounded-lg p-3 ${cls}`}>
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="text-xs opacity-80">{label}</div>
    </div>
  );
}

/* ============================ KOLEDAR ============================ */
function TabUrnik({ initialDate }: { initialDate?: string }) {
  const today = getPuzzleDate();
  const qc = useQueryClient();
  const [cursor, setCursor] = useState(initialDate ?? today); // any date in the shown month
  const [date, setDate] = useState(initialDate ?? today);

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
  const daily = useQuery({
    queryKey: ["admin-daily", date],
    queryFn: () => adminGetDaily({ data: { date } }),
  });
  const month = date.slice(0, 7);
  const planMonth = useQuery({
    queryKey: ["planinka-month", month],
    queryFn: () => adminPlaninkaMonth({ data: { month } }),
  });
  const fluxMonth = useQuery({
    queryKey: ["flux-month", month],
    queryFn: () => adminFluxMonth({ data: { month } }),
  });

  /** DANES ali že objavljeno — vsak poseg zahteva izrecno potrditev. */
  const isLive = date <= today;
  const guard = () =>
    !isLive ||
    confirm(
      `⚠ OPOZORILO: uganka za ${date} je ŽE OBJAVLJENA.\n\n` +
        "Sprememba bo takoj vplivala na igralce, ki že rešujejo — nekaterim se lahko izgubi napredek.\n\n" +
        "Nadaljujem samo, če je res nujno?",
    );

  const povEvents = useQuery({
    queryKey: ["ev", "povezave_events"],
    queryFn: () => adminListEvents({ data: { table: "povezave_events" } }),
  });
  const casEvents = useQuery({
    queryKey: ["ev", "casovnica_events"],
    queryFn: () => adminListEvents({ data: { table: "casovnica_events" } }),
  });
  const vijEvents = useQuery({
    queryKey: ["ev", "vijuga_events"],
    queryFn: () => adminListEvents({ data: { table: "vijuga_events" } }),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-daily", date] });
    qc.invalidateQueries({ queryKey: ["admin-calendar"] });
    qc.invalidateQueries({ queryKey: ["admin-coverage"] });
  };

  const setPlaninkaDiff = useMutation({
    mutationFn: (difficulty: number) =>
      adminSetPlaninkaDayDifficulty({ data: { date, difficulty } }),
    onSuccess: () => {
      invalidateAll();
      qc.invalidateQueries({ queryKey: ["planinka-month"] });
    },
    onError: (e: Error) => alert(e.message),
  });
  const setFluxDiff = useMutation({
    mutationFn: (difficulty: number) => adminUpdateFluxDay({ data: { date, difficulty } }),
    onSuccess: () => {
      invalidateAll();
      qc.invalidateQueries({ queryKey: ["flux-month"] });
    },
    onError: (e: Error) => alert(e.message),
  });

  const setEvent = useMutation({
    mutationFn: (v: { game: "povezave" | "casovnica" | "vijuga"; eventId: string | null }) =>
      adminSetDailyEvent({ data: { date, game: v.game, eventId: v.eventId } }),
    onSuccess: (r) => {
      invalidateAll();
      if (r?.moved && r.from) alert(`Uganka je bila prestavljena z ${r.from} → ${date}.`);
    },
    onError: (e: Error) => alert(e.message),
  });
  const setEditor = useMutation({
    mutationFn: (name: string) => adminSetDailyEditor({ data: { date, editorName: name || null } }),
    onSuccess: invalidateAll,
  });
  const del = useMutation({
    mutationFn: () => adminDeleteDaily({ data: { date } }),
    onSuccess: invalidateAll,
  });

  const d = daily.data;
  const daily_ = (d?.daily ?? null) as null | {
    povezave_event_id: string | null;
    casovnica_event_id: string | null;
    vijuga_event_id: string | null;
    editor_name?: string | null;
  };
  const currentPov = daily_?.povezave_event_id ?? null;
  const currentCas = daily_?.casovnica_event_id ?? null;
  const currentVij = daily_?.vijuga_event_id ?? null;
  const currentEditor = daily_?.editor_name ?? "";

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
          <button
            onClick={() => {
              setCursor(today);
              setDate(today);
            }}
            className="text-muted-foreground underline"
          >
            Danes
          </button>
        </div>
      </div>

      <section className="rounded-2xl bg-card border border-border p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="font-bold">
              {formatDateSlovenian(date)}{" "}
              <span className="text-muted-foreground text-xs">({date})</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {d?.exists ? "Zapis obstaja" : "Ta dan še nima zapisa"}
            </div>
            {isLive && (
              <div className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                ⚠ {date === today ? "Danes objavljeno" : "Že objavljeno"} — urejaj samo v nujnih
                primerih
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {d?.exists && (
              <button
                onClick={() => {
                  if (confirm("Res izbrišem cel dan?")) del.mutate();
                }}
                className="rounded-full border border-red-300 text-red-600 px-3 py-1.5 text-xs font-bold"
              >
                Izbriši dan
              </button>
            )}
          </div>
        </div>

        {/* Preview buttons */}
        <div className="grid grid-cols-5 gap-2">
          {(["povezave", "casovnica", "vijuga", "planinka", "odmev"] as const).map((g) => (
            <Link
              key={g}
              to="/admin/preview/$game"
              params={{ game: g }}
              search={{ date }}
              className="rounded-lg bg-muted px-2 py-2 text-center text-xs font-bold hover:bg-accent capitalize"
            >
              ▶ {g}
            </Link>
          ))}
        </div>

        <EditorRow label="Povezave — izberi event">
          <SinglePicker
            value={currentPov}
            options={(povEvents.data ?? []).map((e) => ({
              id: e.id,
              label: e.name ?? "(brez imena)",
            }))}
            onChange={(id) => {
              if (guard()) setEvent.mutate({ game: "povezave", eventId: id });
            }}
            allowNull
          />
        </EditorRow>
        <EditorRow label="Časovnica — izberi event">
          <SinglePicker
            value={currentCas}
            options={(casEvents.data ?? []).map((e) => ({
              id: e.id,
              label: `${e.icon ?? "📅"} ${e.theme ?? "(brez teme)"}`,
            }))}
            onChange={(id) => {
              if (guard()) setEvent.mutate({ game: "casovnica", eventId: id });
            }}
            allowNull
          />
        </EditorRow>
        <EditorRow label="Vijuga — izberi event">
          <SinglePicker
            value={currentVij}
            options={(vijEvents.data ?? []).map((e) => ({
              id: e.id,
              label: `${e.icon ?? "〰️"} ${e.theme ?? "(brez teme)"} · ${(e.grid ?? []).length} vrstic`,
            }))}
            onChange={(id) => {
              if (guard()) setEvent.mutate({ game: "vijuga", eventId: id });
            }}
            allowNull
          />
        </EditorRow>

        <EditorRow label="Odmev — poišči pesem dneva">
          <OdmevSongPicker date={date} />
        </EditorRow>

        <EditorRow label="Planinka — težavnost dneva">
          <DifficultyPicker
            value={planMonth.data?.find((x) => x.date === date)?.difficulty ?? null}
            onChange={(v) => {
              if (guard()) setPlaninkaDiff.mutate(v);
            }}
            note={planMonth.data?.find((x) => x.date === date)?.peak ?? undefined}
          />
        </EditorRow>

        <EditorRow label="Preklop — težavnost dneva (neobvezna igra)">
          <DifficultyPicker
            value={fluxMonth.data?.find((x) => x.date === date)?.difficulty ?? null}
            onChange={(v) => {
              if (guard()) setFluxDiff.mutate(v);
            }}
            note={(() => {
              const f = fluxMonth.data?.find((x) => x.date === date);
              return f?.size ? `mreža ${f.size}×${f.size}` : undefined;
            })()}
          />
        </EditorRow>

        <EditorRow label="Križanke (neobvezne) — dodeli iz zaloge">
          <div className="space-y-2">
            {(["mini", "midi", "skandi"] as const).map((v) => (
              <CrosswordDayPicker key={v} variant={v} date={date} guard={guard} />
            ))}
          </div>
        </EditorRow>

        <EditorRow label="Danes pripravil (urednik dneva)">
          <input
            key={date + (daily_?.editor_name ?? "")}
            defaultValue={currentEditor}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== currentEditor) setEditor.mutate(v);
            }}
            placeholder="npr. Ana Novak"
            className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
          />
        </EditorRow>
      </section>
    </div>
  );
}

function DifficultyPicker({
  value,
  onChange,
  note,
}: {
  value: number | null;
  onChange: (v: number) => void;
  note?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onClick={() => onChange(n)}
          className={`rounded-full border px-3 py-1 text-xs font-bold ${value === n ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground"}`}
        >
          {n}
        </button>
      ))}
      <span className="ml-2 text-xs text-muted-foreground">
        {value ? (note ?? "") : "ni dodeljeno — izberi težavnost"}
      </span>
    </div>
  );
}

function CrosswordDayPicker({
  variant,
  date,
  guard,
}: {
  variant: "mini" | "midi" | "skandi";
  date: string;
  guard: () => boolean;
}) {
  const qc = useQueryClient();
  const month = date.slice(0, 7);
  const days = useQuery({
    queryKey: ["crossword-month", variant, month],
    queryFn: () => adminCrosswordMonth({ data: { variant, month } }),
  });
  const pool = useQuery({
    queryKey: ["crosswords", variant],
    queryFn: () => adminListCrosswords({ data: { variant } }),
  });
  const setDate = useMutation({
    mutationFn: (v: { id: string; date: string | null }) => adminSetCrosswordDate({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crossword-month"] });
      qc.invalidateQueries({ queryKey: ["crosswords"] });
      qc.invalidateQueries({ queryKey: ["admin-calendar"] });
    },
    onError: (e: Error) => alert(e.message),
  });
  const row = days.data?.days?.find((r) => r.date === date);
  const free = (pool.data?.items ?? []).filter((p) => !p.publicationDate);
  const label = { mini: "Mini", midi: "Midi", skandi: "Skandi" }[variant];
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs font-bold">{label}</span>
      {row?.id ? (
        <>
          <span className="flex-1 min-w-0 truncate text-xs">{row.title}</span>
          <button
            onClick={() => {
              if (guard()) setDate.mutate({ id: row.id!, date: null });
            }}
            className="text-xs text-red-600 underline"
          >
            odstrani
          </button>
        </>
      ) : (
        <select
          value=""
          onChange={(e) => {
            if (e.target.value && guard()) setDate.mutate({ id: e.target.value, date });
          }}
          className="flex-1 rounded border border-border bg-background px-2 py-1 text-xs"
        >
          <option value="">— brez / dodeli iz zaloge ({free.length}) —</option>
          {free.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({p.rows}×{p.cols})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function EditorRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">
        {label}
      </div>
      {children}
    </div>
  );
}

function SinglePicker({
  value,
  options,
  onChange,
  allowNull,
}: {
  value: string | null;
  options: { id: string; label: string }[];
  onChange: (id: string | null) => void;
  allowNull?: boolean;
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || (allowNull ? null : ""))}
      className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
    >
      <option value="">{allowNull ? "— brez —" : "— izberi —"}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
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

type EvTab = EvTable | "flux" | "mini" | "midi" | "skandi";
const EV_TAB_LABEL: Record<EvTab, string> = {
  ...EV_LABEL,
  flux: "Preklop",
  mini: "Mini",
  midi: "Midi",
  skandi: "Velika skandinavka",
};

function TabEventi() {
  const qc = useQueryClient();
  const [table, setTable] = useState<EvTab>("povezave_events");
  const autoPlan = useMutation({
    mutationFn: () => adminAutoPlanAll(),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin-coverage"] });
      qc.invalidateQueries({ queryKey: ["admin-calendar"] });
      const parts = (
        [...Object.entries(r.result), ...Object.entries(r.optionalResult ?? {})] as Array<
          [string, { assigned: number; lastDate: string | null }]
        >
      )
        .filter(([, v]) => v.assigned > 0)
        .map(([g, v]) => `${ALL_GAME_LABEL[g] ?? g}: +${v.assigned} (do ${v.lastDate ?? "—"})`);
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
          <div className="text-xs text-muted-foreground">
            Vsak neuporabljen event se dodeli prvemu prostemu prihajajočemu dnevu za svojo igro —
            dokler ne zmanjka ugank.
          </div>
        </div>
        <button
          onClick={() => {
            if (confirm("Razporedim vse neuporabljene uganke v prihodnost?")) autoPlan.mutate();
          }}
          disabled={autoPlan.isPending}
          className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
        >
          {autoPlan.isPending ? "Planiram…" : "Planiraj vse"}
        </button>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-full bg-muted p-1 text-xs font-bold">
        {(Object.keys(EV_TAB_LABEL) as EvTab[]).map((k) => (
          <button
            key={k}
            onClick={() => setTable(k)}
            className={`whitespace-nowrap rounded-full px-3 py-2 ${table === k ? "bg-card shadow" : "text-muted-foreground"}`}
          >
            {EV_TAB_LABEL[k]}
          </button>
        ))}
      </div>
      {table === "flux" ? (
        <div className="space-y-4">
          <OptionalVisibilityCard gameKey="flux" />
          <FluxMonthPlanner />
        </div>
      ) : table === "mini" || table === "midi" || table === "skandi" ? (
        <div className="space-y-4">
          <OptionalVisibilityCard key={table} gameKey={table} />
          <CrosswordPlanner key={`p-${table}`} variant={table} />
          <CrosswordImportSection key={`i-${table}`} lockVariant={table} />
        </div>
      ) : (
        <EventTable table={table} />
      )}
    </div>
  );
}

function emptyEvent(table: EvTable): Record<string, unknown> {
  switch (table) {
    case "povezave_events":
      return {
        name: "Nov event",
        groups: [
          { level: 0, name: "Rumena", words: ["", "", "", ""] },
          { level: 1, name: "Zelena", words: ["", "", "", ""] },
          { level: 2, name: "Modra", words: ["", "", "", ""] },
          { level: 3, name: "Vijolična", words: ["", "", "", ""] },
        ],
      };
    case "casovnica_events":
      return {
        theme: "Nova tema",
        icon: "📅",
        items: Array.from({ length: 5 }, () => ({ text: "", year: 2000, yearLabel: "", fact: "" })),
      };
    case "vijuga_events":
      return {
        theme: "Nova tema",
        icon: "〰️",
        grid: ["ABCD", "EFGH", "IJKL", "MNOP"],
        words: [
          {
            word: "PRIMER",
            path: [
              [0, 0],
              [0, 1],
              [0, 2],
              [0, 3],
              [0, 4],
              [0, 5],
            ],
          },
        ],
      };
    case "planinka_events":
      return {
        peak: "Triglav",
        name: "Triglav",
        difficulty: 3,
        size: 7,
        checkpoints: [],
        solution: [],
      };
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
      const r = row as unknown as { peak?: string; difficulty?: number };
      return `⛰️ ${r.peak ?? "(brez vrha)"} · težavnost ${r.difficulty ?? 3}/5`;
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
      return `[{"peak":"Triglav","difficulty":3}]`;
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ev", table] });
      qc.invalidateQueries({ queryKey: ["ev"] });
      qc.invalidateQueries({ queryKey: ["planinka-month"] });
    },
    onError: (e: Error) => alert(`Shranjevanje ni uspelo: ${e.message}`),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteEvent({ data: { table, id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ev", table] }),
    onError: (e: Error) => alert(`Brisanje ni uspelo: ${e.message}`),
  });
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [filter, setFilter] = useState<"vse" | "neuporabljene" | "nacrtovane" | "uporabljene">(
    "vse",
  );
  const game = (
    {
      povezave_events: "povezave",
      casovnica_events: "casovnica",
      vijuga_events: "vijuga",
      planinka_events: "planinka",
    } as const
  )[table];
  const plan = useMutation({
    mutationFn: async (v: { id: string; date?: string }): Promise<unknown> =>
      v.date
        ? adminSetDailyEvent({ data: { date: v.date, game, eventId: v.id } })
        : adminAutoAssignEvent({ data: { game, eventId: v.id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ev"] });
      qc.invalidateQueries();
    },
    onError: (e: Error) => alert(`Načrtovanje ni uspelo: ${e.message}`),
  });
  const todayIso = new Date().toISOString().slice(0, 10);
  const status = (row: unknown) => {
    const used = (row as { usedOn?: string[] }).usedOn ?? [];
    if (used.length === 0) return "neuporabljene";
    return used.some((d) => d >= todayIso) ? "nacrtovane" : "uporabljene";
  };
  const all = list.data ?? [];
  const counts = { vse: all.length, neuporabljene: 0, nacrtovane: 0, uporabljene: 0 };
  for (const r of all) counts[status(r)] += 1;
  const shown = all
    .filter((r) => filter === "vse" || status(r) === filter)
    .sort((a, b) => Number(status(b) === "neuporabljene") - Number(status(a) === "neuporabljene"));

  return (
    <div className="space-y-3">
      {table === "planinka_events" && <PlaninkaMonthPlanner />}
      <div className="rounded-2xl bg-card border border-border p-4 space-y-3">
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-bold ${counts.neuporabljene < 7 ? "border-destructive text-destructive" : "border-border"}`}
        >
          Zaloga: {counts.neuporabljene} neuporabljenih ugank, pripravljenih za načrtovanje
          {counts.neuporabljene < 7 && " — zmanjkuje, dodaj nove"}
        </div>
        <div className="flex flex-wrap gap-1 text-[11px] font-bold">
          {(
            [
              ["vse", "Vse"],
              ["neuporabljene", "Neuporabljene"],
              ["nacrtovane", "Načrtovane"],
              ["uporabljene", "Že uporabljene"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-full border px-3 py-1 ${filter === k ? "border-foreground bg-foreground text-background" : "border-border"}`}
            >
              {l} ({counts[k]})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Iskanje…"
            className="flex-1 min-w-40 rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
          <button
            onClick={() => setEditing(emptyEvent(table))}
            className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
          >
            + Nov event
          </button>
          <BulkImportBtn
            table={table}
            onImported={() => qc.invalidateQueries({ queryKey: ["ev", table] })}
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto text-sm">
          <ul className="divide-y divide-border">
            {shown.map((row) => {
              const used = (row as unknown as { usedOn?: string[] }).usedOn ?? [];
              const future = used.filter((d) => d >= todayIso);
              const past = used.filter((d) => d < todayIso);
              const unused = used.length === 0;
              return (
                <li
                  key={row.id}
                  className={`py-2 flex items-start justify-between gap-3 ${unused ? "border-l-4 border-l-emerald-500 pl-2" : ""}`}
                >
                  <div className="text-sm flex-1 min-w-0">
                    <div>{eventSummary(table, row)}</div>
                    <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                      {unused && (
                        <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 font-bold">
                          NEUPORABLJENA · na voljo
                        </span>
                      )}
                      {future.map((d) => (
                        <span
                          key={d}
                          className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-bold"
                        >
                          📅 {d}
                        </span>
                      ))}
                      {past.map((d) => (
                        <span
                          key={d}
                          className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                        >
                          ✓ {d}
                        </span>
                      ))}
                    </div>
                    {unused && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <button
                          disabled={plan.isPending}
                          onClick={() => plan.mutate({ id: row.id })}
                          className="rounded-full bg-foreground px-3 py-1 font-bold text-background"
                        >
                          + Načrtuj na prvi prosti dan
                        </button>
                        <input
                          type="date"
                          min={todayIso}
                          className="rounded border border-border bg-background px-2 py-0.5"
                          onChange={(e) => {
                            const d = e.target.value;
                            if (
                              d &&
                              confirm(
                                `Načrtujem za ${d}? Morebitna obstoječa uganka tega dne postane spet neuporabljena.`,
                              )
                            )
                              plan.mutate({ id: row.id, date: d });
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="whitespace-nowrap">
                    <button
                      onClick={() => setEditing(row as unknown as Record<string, unknown>)}
                      className="text-xs font-bold text-primary underline"
                    >
                      Uredi
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Izbrišem?")) del.mutate(row.id);
                      }}
                      className="ml-2 text-xs text-red-600 underline"
                    >
                      Izbriši
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.isLoading && <div className="p-3 text-xs text-muted-foreground">Nalagam…</div>}
          {!list.isLoading && (list.data ?? []).length === 0 && (
            <div className="p-3 text-xs text-muted-foreground">Ni eventov. Dodaj prvega.</div>
          )}
        </div>

        {editing && (
          <EventEditor
            table={table}
            row={editing}
            onCancel={() => setEditing(null)}
            onSave={(row) => {
              upsert.mutate(row);
              setEditing(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

function EventEditor({
  table,
  row,
  onCancel,
  onSave,
}: {
  table: EvTable;
  row: Record<string, unknown>;
  onCancel: () => void;
  onSave: (row: Record<string, unknown>) => void;
}) {
  if (table === "povezave_events")
    return <PovezaveEditor initial={row} onSave={onSave} onCancel={onCancel} />;
  if (table === "casovnica_events")
    return <CasovnicaEditor initial={row} onSave={onSave} onCancel={onCancel} />;
  if (table === "planinka_events")
    return <PlaninkaEditor initial={row} onSave={onSave} onCancel={onCancel} />;
  return <VijugaEditor initial={row} onSave={onSave} onCancel={onCancel} />;
}

function BulkImportBtn({ table, onImported }: { table: EvTable; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const imp = useMutation({
    mutationFn: (rows: Array<Record<string, unknown>>) =>
      adminBulkImportEvents({ data: { table, rows } }),
    onSuccess: (r) => {
      setMsg(`Uvoženih: ${r.count}`);
      onImported();
    },
    onError: (e: Error) => setErr(e.message),
  });
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-full border border-border px-3 py-1.5 text-xs font-bold"
      >
        ⬆ Uvozi JSON
      </button>
    );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Uvoz eventov — {EV_LABEL[table]}</h3>
          <button onClick={() => setOpen(false)} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Prilepi JSON polje. Primer:{" "}
          <code className="break-all text-[10px]">{sampleImport(table)}</code>
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="[ {...}, {...} ]"
          className="mt-3 w-full h-72 rounded border border-border bg-background p-2 font-mono text-xs"
        />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        {msg && <div className="mt-2 text-xs text-emerald-700">{msg}</div>}
        <div className="mt-3 flex gap-2 justify-end">
          <button
            onClick={() => setOpen(false)}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Prekliči
          </button>
          <button
            onClick={() => {
              setErr(null);
              setMsg(null);
              try {
                const p = JSON.parse(text);
                if (!Array.isArray(p)) throw new Error("Vnos mora biti JSON polje.");
                imp.mutate(p);
              } catch (e) {
                setErr(String(e));
              }
            }}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            {imp.isPending ? "Uvažam…" : "Uvozi"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================ UREDNIŠKE NOTE ============================ */
type EditorialRow = {
  md: string;
  tag: string | null;
  occasion: string;
  note: string;
  theme: string | null;
};

function TabEditorialNotes() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["editorial-notes"],
    queryFn: () => adminListEditorialNotes(),
  });
  const [editing, setEditing] = useState<EditorialRow | null>(null);
  const [search, setSearch] = useState("");

  const upsert = useMutation({
    mutationFn: (row: EditorialRow) => adminUpsertEditorialNote({ data: { row } }),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["editorial-notes"] });
    },
  });
  const del = useMutation({
    mutationFn: (md: string) => adminDeleteEditorialNote({ data: { md } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["editorial-notes"] }),
  });

  const rows = (list.data ?? []) as EditorialRow[];
  const filtered = rows.filter(
    (r) =>
      !search ||
      r.occasion.toLowerCase().includes(search.toLowerCase()) ||
      r.note.toLowerCase().includes(search.toLowerCase()) ||
      r.md.includes(search),
  );

  return (
    <div className="space-y-4">
      <DailyVisualsSection />
      <section className="rounded-2xl bg-card border border-border p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-bold">Uredniške note dneva</h2>
            <p className="text-xs text-muted-foreground">
              Ena misel na dan (MM-DD). Prikaže se pred vsako uganko. Letno se ponavlja.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`rounded-full px-3 py-1 text-xs font-bold ${rows.length >= 365 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}
            >
              {rows.length} / 366
            </div>
            <BulkEditorialImport
              onDone={() => qc.invalidateQueries({ queryKey: ["editorial-notes"] })}
            />
            <button
              onClick={() =>
                setEditing({ md: "01-01", tag: null, occasion: "", note: "", theme: null })
              }
              className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
            >
              + Dodaj
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-card border border-border p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Iskanje po datumu, priložnosti ali besedilu…"
          className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
        />
        <div className="mt-3 max-h-[60vh] overflow-y-auto">
          <ul className="divide-y divide-border text-sm">
            {filtered.map((r) => (
              <li key={r.md} className="py-2 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="font-mono font-bold text-foreground">{r.md}</span>
                    {r.tag && <span className="rounded-full bg-muted px-2 py-0.5">{r.tag}</span>}
                  </div>
                  <div className="mt-0.5 font-bold">{r.occasion}</div>
                  <div className="text-muted-foreground">{r.note}</div>
                </div>
                <div className="whitespace-nowrap">
                  <button
                    onClick={() => setEditing(r)}
                    className="text-xs font-bold text-primary underline"
                  >
                    Uredi
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Izbrišem ${r.md}?`)) del.mutate(r.md);
                    }}
                    className="ml-2 text-xs text-red-600 underline"
                  >
                    Izbriši
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {list.isLoading && <div className="p-3 text-xs text-muted-foreground">Nalagam…</div>}
          {!list.isLoading && rows.length === 0 && (
            <div className="p-3 text-xs text-muted-foreground">
              Še ni uredniških not. Uvozi JSON.
            </div>
          )}
        </div>
      </section>

      {editing && (
        <EditorialEditor
          row={editing}
          onCancel={() => setEditing(null)}
          onSave={(row) => upsert.mutate(row)}
        />
      )}
    </div>
  );
}

function EditorialEditor({
  row,
  onCancel,
  onSave,
}: {
  row: EditorialRow;
  onCancel: () => void;
  onSave: (row: EditorialRow) => void;
}) {
  const [r, setR] = useState(row);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Uredniška nota — {r.md}</h3>
          <button onClick={onCancel} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Datum (MM-DD)
          <input
            value={r.md}
            onChange={(e) => setR({ ...r, md: e.target.value })}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm font-mono"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Tag
          <input
            value={r.tag ?? ""}
            onChange={(e) => setR({ ...r, tag: e.target.value || null })}
            placeholder="PRAZNIK / SEZONA / SVETOVNI DAN / OBLETNICA"
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Priložnost
          <input
            value={r.occasion}
            onChange={(e) => setR({ ...r, occasion: e.target.value })}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Besedilo
          <textarea
            value={r.note}
            onChange={(e) => setR({ ...r, note: e.target.value })}
            rows={4}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Tema
          <input
            value={r.theme ?? ""}
            onChange={(e) => setR({ ...r, theme: e.target.value || null })}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Prekliči
          </button>
          <button
            onClick={() => onSave(r)}
            disabled={!r.md || !r.occasion.trim() || !r.note.trim()}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-40"
          >
            Shrani
          </button>
        </div>
      </div>
    </div>
  );
}

function BulkEditorialImport({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const imp = useMutation({
    mutationFn: (rows: Array<Record<string, unknown>>) =>
      adminBulkImportEditorialNotes({ data: { rows } }),
    onSuccess: (r) => {
      setMsg(`Uvoženih: ${r.count}`);
      onDone();
    },
    onError: (e: Error) => setErr(e.message),
  });
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-full border border-border px-3 py-1.5 text-xs font-bold"
      >
        ⬆ Uvozi JSON
      </button>
    );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Uvoz uredniških not (365+)</h3>
          <button onClick={() => setOpen(false)} className="text-xs text-muted-foreground">
            Zapri
          </button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          JSON polje. Vsak vnos:{" "}
          <code className="text-[10px]">{`{"date":"MM-DD","tag":"…","occasion":"…","note":"…","theme":"…"}`}</code>
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='[ {"date":"01-01", "occasion":"…", "note":"…"}, … ]'
          className="mt-3 w-full h-72 rounded border border-border bg-background p-2 font-mono text-xs"
        />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        {msg && <div className="mt-2 text-xs text-emerald-700">{msg}</div>}
        <div className="mt-3 flex gap-2 justify-end">
          <button
            onClick={() => setOpen(false)}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Prekliči
          </button>
          <button
            onClick={() => {
              setErr(null);
              setMsg(null);
              try {
                const p = JSON.parse(text);
                if (!Array.isArray(p)) throw new Error("Vnos mora biti JSON polje.");
                imp.mutate(p);
              } catch (e) {
                setErr(String(e));
              }
            }}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            {imp.isPending ? "Uvažam…" : "Uvozi"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================ ODMEV SONG PICKER ============================ */
interface ITunesTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  artworkUrl100: string;
  previewUrl?: string;
}

function OdmevSongPicker({ date }: { date: string }) {
  const qc = useQueryClient();
  const current = useQuery({
    queryKey: ["admin-daily-song", date],
    queryFn: () => adminGetDailySong({ data: { date } }),
  });
  const setSong = useMutation({
    mutationFn: (payload: {
      title: string;
      artist: string;
      previewUrl: string;
      artworkUrl: string | null;
      itunesId: number | null;
      category: string;
      clipStartMs: number;
    }) => adminSetDailySong({ data: { date, ...payload } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-daily-song", date] }),
  });
  const setClip = useMutation({
    mutationFn: (clipStartMs: number) => adminSetSongClipStart({ data: { date, clipStartMs } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-daily-song", date] }),
  });
  const delSong = useMutation({
    mutationFn: () => adminDeleteDailySong({ data: { date } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-daily-song", date] }),
  });

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ITunesTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<ITunesTrack | null>(null);
  const [category, setCategory] = useState("");
  const [clipMs, setClipMs] = useState(0);
  const [curClipMs, setCurClipMs] = useState<number | null>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const resp = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`,
        );
        const j = (await resp.json()) as { results: ITunesTrack[] };
        setResults((j.results ?? []).filter((r) => r.previewUrl));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [query]);

  const cur = current.data;
  const curClip = curClipMs ?? cur?.clip_start_ms ?? 0;

  return (
    <div className="space-y-2">
      {cur && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-2">
          <div className="flex items-center gap-3">
            {cur.artwork_url && (
              <img src={cur.artwork_url} alt="" className="h-12 w-12 rounded object-cover" />
            )}
            <div className="flex-1 min-w-0 text-xs">
              <div className="font-bold truncate">{cur.title}</div>
              <div className="text-muted-foreground truncate">{cur.artist}</div>
              <div className="text-muted-foreground">
                Kategorija: <b className="text-foreground">{cur.category}</b>
              </div>
            </div>
            <button
              onClick={() => delSong.mutate()}
              className="rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
            >
              Odstrani
            </button>
          </div>
          <SongClipPicker previewUrl={cur.preview_url} valueMs={curClip} onChange={setCurClipMs} />
          <button
            onClick={() => setClip.mutate(curClip)}
            disabled={setClip.isPending || curClip === (cur.clip_start_ms ?? 0)}
            className="w-full rounded bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
          >
            {setClip.isPending
              ? "Shranjujem…"
              : curClip === (cur.clip_start_ms ?? 0)
                ? "Začetek odlomka shranjen"
                : "Shrani začetek odlomka"}
          </button>
        </div>
      )}

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Poišči pesem (naslov ali izvajalec)…"
        className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
      />
      {searching && <div className="text-[11px] text-muted-foreground">Iščem…</div>}
      {results.length > 0 && (
        <ul className="max-h-56 overflow-y-auto rounded border border-border divide-y divide-border">
          {results.map((r) => (
            <li key={r.trackId}>
              <button
                onClick={() => setSelected(r)}
                className={`w-full flex items-center gap-2 px-2 py-2 text-left hover:bg-muted ${selected?.trackId === r.trackId ? "bg-muted" : ""}`}
              >
                {r.artworkUrl100 && (
                  <img src={r.artworkUrl100} alt="" className="h-8 w-8 rounded object-cover" />
                )}
                <div className="flex-1 min-w-0 text-xs">
                  <div className="truncate font-bold">{r.trackName}</div>
                  <div className="truncate text-muted-foreground">{r.artistName}</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <div className="rounded-lg border border-dashed border-primary p-2 space-y-2">
          <div className="text-[11px] text-muted-foreground">Izbrana pesem</div>
          <div className="flex items-center gap-2">
            {selected.artworkUrl100 && (
              <img src={selected.artworkUrl100} alt="" className="h-10 w-10 rounded object-cover" />
            )}
            <div className="flex-1 min-w-0 text-xs">
              <div className="truncate font-bold">{selected.trackName}</div>
              <div className="truncate text-muted-foreground">{selected.artistName}</div>
            </div>
          </div>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Ime kategorije dneva (npr. Poletni evergreeni)"
            className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
          />
          {selected.previewUrl && (
            <SongClipPicker
              previewUrl={selected.previewUrl}
              valueMs={clipMs}
              onChange={setClipMs}
            />
          )}
          <div className="flex gap-2">
            <button
              onClick={() => {
                if (!selected.previewUrl || !category.trim()) return;
                setSong.mutate({
                  title: selected.trackName,
                  artist: selected.artistName,
                  previewUrl: selected.previewUrl,
                  artworkUrl: selected.artworkUrl100
                    ? selected.artworkUrl100.replace("100x100", "300x300")
                    : null,
                  itunesId: selected.trackId,
                  category: category.trim(),
                  clipStartMs: clipMs,
                });
                setSelected(null);
                setQuery("");
                setResults([]);
                setCategory("");
                setClipMs(0);
                setCurClipMs(null);
              }}

              disabled={!category.trim()}
              className="flex-1 rounded bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
            >
              Potrdi pesem dneva
            </button>
            <button
              onClick={() => setSelected(null)}
              className="rounded border border-border px-3 py-2 text-xs"
            >
              Prekliči
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================ ARHIV ============================ */
const ARCHIVE_GAMES = [
  "povezave",
  "casovnica",
  "vijuga",
  "planinka",
  "odmev",
  "flux",
  "mini",
  "midi",
  "skandi",
] as const;
type ArchiveGameFilter = (typeof ARCHIVE_GAMES)[number];

const ARCHIVE_LABEL: Record<string, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  planinka: "Planinka",
  odmev: "Odmev",
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Skandinavka",
};

function formatArchiveNum(n: number): string {
  const s = String(n);
  return "#" + (s.length < 3 ? s.padStart(3, "0") : s);
}

function TabArhiv() {
  const [game, setGame] = useState<ArchiveGameFilter | "vse">("vse");
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["admin-archive", game, search],
    queryFn: () =>
      adminListArchive({
        data: {
          game: game === "vse" ? undefined : game,
          search: search.trim() || undefined,
          limit: 200,
        },
      }),
  });
  const rows = q.data?.rows ?? [];
  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-card border border-border p-4">
        <h2 className="font-bold">Arhiv ugank</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Interni pregled vseh ugank po zaporednih številkah. Vsaka igra ima svoj neodvisen niz.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 items-center">
          <select
            value={game}
            onChange={(e) => setGame(e.target.value as ArchiveGameFilter | "vse")}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          >
            <option value="vse">Vse igre</option>
            {ARCHIVE_GAMES.map((g) => (
              <option key={g} value={g}>
                {ARCHIVE_LABEL[g] ?? g}
              </option>
            ))}
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Išči po naslovu / temi…"
            className="flex-1 min-w-[160px] rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          />
          <span className="text-xs text-muted-foreground">Skupaj: {q.data?.total ?? 0}</span>
        </div>
      </div>

      <div className="rounded-2xl bg-card border border-border overflow-hidden">
        {q.isLoading ? (
          <div className="p-4 text-xs text-muted-foreground">Nalagam…</div>
        ) : rows.length === 0 ? (
          <div className="p-4 text-xs text-muted-foreground">Ni zapisov.</div>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-muted text-muted-foreground uppercase text-[10px]">
              <tr>
                <th className="text-left px-3 py-2">Igra</th>
                <th className="text-left px-3 py-2">Št.</th>
                <th className="text-left px-3 py-2">Datum</th>
                <th className="text-left px-3 py-2">Status</th>
                <th className="text-left px-3 py-2">Naslov / Tema</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-3 py-2">{ARCHIVE_LABEL[r.game_type] ?? r.game_type}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">
                    {formatArchiveNum(r.puzzle_number)}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{r.publication_date ?? "—"}</td>
                  <td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2">
                    <ArchiveTitleCell
                      id={r.id}
                      value={r.title || r.theme || ""}
                      onSaved={() => q.refetch()}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function ArchiveTitleCell({
  id,
  value,
  onSaved,
}: {
  id: string;
  value: string;
  onSaved: () => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => {
    setText(value);
  }, [value]);
  const save = useMutation({
    mutationFn: () => adminSetArchiveTitle({ data: { id, title: text.trim() } }),
    onSuccess: onSaved,
  });
  const dirty = text.trim() !== value.trim();
  return (
    <div className="flex items-center gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Dodaj ime uganke…"
        className="flex-1 min-w-[140px] rounded-lg border border-border bg-background px-2 py-1 text-xs"
      />
      {dirty && (
        <button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="rounded-lg bg-foreground text-background px-2 py-1 text-[10px] font-bold disabled:opacity-50"
        >
          {save.isPending ? "…" : "Shrani"}
        </button>
      )}
    </div>
  );
}

/* ============================ TEST E-POŠTE ============================ */
function TestEmailCard() {
  const [to, setTo] = useState("info@5ob5.si");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => adminSendTestEmail({ data: { to: to.trim() } }),
    onSuccess: (r) => {
      setErr(null);
      setMsg(`Poslano ✓ (id: ${r.id ?? "—"})`);
    },
    onError: (e: Error) => {
      setMsg(null);
      setErr(e.message);
    },
  });
  return (
    <section className="rounded-2xl bg-card border border-border p-4">
      <h2 className="font-bold">Test e-pošte (Resend)</h2>
      <p className="text-xs text-muted-foreground mt-1">
        Pošiljatelj: Top5ob5 &lt;noreply@5ob5.si&gt; · Odgovori na: info@5ob5.si
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          type="email"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="tvoj@email.si"
          className="flex-1 min-w-[220px] rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          onClick={() => send.mutate()}
          disabled={send.isPending || !to.trim()}
          className="rounded-xl bg-foreground text-background px-4 py-2 text-sm font-bold disabled:opacity-50"
        >
          {send.isPending ? "Pošiljam…" : "Pošlji test"}
        </button>
      </div>
      {msg && <div className="mt-2 text-xs font-bold text-green-700">{msg}</div>}
      {err && <div className="mt-2 text-xs font-bold text-red-600">{err}</div>}
    </section>
  );
}
