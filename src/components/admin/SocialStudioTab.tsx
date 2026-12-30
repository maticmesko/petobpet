import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Save, Sparkles, Trash2, Wand2, RefreshCw, Package } from "lucide-react";
import { adminGetDaily, adminListDailyVisuals } from "@/lib/admin.functions";
import { adminGetCrossword, getCrosswordAvailability } from "@/lib/bonus.functions";
import {
  socialAiCaptions,
  socialDailyInsights,
  socialDeleteAsset,
  socialListAssets,
  socialSaveAsset,
  socialSetAssetStatus,
  socialWeeklyStats,
} from "@/lib/social.functions";
import {
  FORMATS,
  GAME_LABEL,
  TONE_LABEL,
  type AssetSpec,
  type FormatKey,
  type Tone,
} from "@/lib/social/spec";
import { buildCaptions } from "@/lib/social/captions";
import { buildSpecs, type CwMap, type DailyLike } from "@/lib/social/build";
import { downloadCanvas, renderAsset } from "@/lib/social/render";
import { AssetPreview } from "./social/AssetPreview";
import { AssetEditor, applyOverride, type SpecOverride } from "./social/AssetEditor";
import { InsightsPanel, type InsightsData } from "./social/InsightsPanel";
import { BulkFactory } from "./social/BulkFactory";
import { getPuzzleDate, puzzleNumber, formatDateSlovenian } from "@/lib/time";

const SECTIONS: Array<{ id: AssetSpec["section"]; label: string }> = [
  { id: "daily", label: "Dnevni paket" },
  { id: "blank", label: "Prazni templati" },
  { id: "insights", label: "Podatki in zanimivosti" },
  { id: "atoms", label: "Content atomi" },
  { id: "solutions", label: "Rešitve" },
  { id: "feature", label: "Uganka za skupno reševanje" },
  { id: "weekly", label: "Tedenska statistika" },
];

const VIEWS = [
  { id: "studio", label: "Studio" },
  { id: "insights", label: "Priporočila" },
  { id: "bulk", label: "Bulk" },
] as const;

function pct(x: number) {
  return `${Math.round(x * 100)} %`;
}

export function SocialStudioTab() {
  const qc = useQueryClient();
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("studio");
  const [date, setDate] = useState(() => getPuzzleDate());
  const [tone, setTone] = useState<Tone>("editorial");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [format, setFormat] = useState<FormatKey>("story");
  const [ig, setIg] = useState("");
  const [fb, setFb] = useState("");
  const [dirty, setDirty] = useState(false);
  const [featureGame, setFeatureGame] = useState("povezave");
  const [aiVariants, setAiVariants] = useState<Array<{ ig: string; fb: string }>>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, SpecOverride>>({});

  const daily = useQuery({
    queryKey: ["social-daily", date],
    queryFn: () => adminGetDaily({ data: { date } }),
  });
  const cwIds = useQuery({
    queryKey: ["social-cw-ids", date],
    queryFn: () => getCrosswordAvailability({ data: { date } }),
  });
  const cwList = useQuery({
    queryKey: ["social-cw", date, cwIds.data?.puzzleIds],
    enabled: Boolean(cwIds.data),
    queryFn: async () => {
      const ids = cwIds.data?.puzzleIds ?? {};
      const out: CwMap = {};
      for (const [variant, id] of Object.entries(ids)) {
        if (!id) {
          out[variant] = null;
          continue;
        }
        const res = await adminGetCrossword({ data: { id } });
        const p = res.puzzle as unknown as {
          pattern?: string[];
          solution?: string[];
          title?: string;
        } | null;
        out[variant] = p?.pattern
          ? { pattern: p.pattern, solution: p.solution ?? [], title: p.title ?? "" }
          : null;
      }
      return out;
    },
  });
  const visuals = useQuery({
    queryKey: ["social-visuals"],
    queryFn: () => adminListDailyVisuals(),
  });
  const weekly = useQuery({
    queryKey: ["social-weekly", date],
    queryFn: () => socialWeeklyStats({ data: { date } }),
  });
  const insights = useQuery({
    queryKey: ["social-insights", date],
    queryFn: () => socialDailyInsights({ data: { date } }),
  });
  const assets = useQuery({
    queryKey: ["social-assets"],
    queryFn: () => socialListAssets({ data: {} }),
  });

  const num = puzzleNumber(date);
  const dateLabel = formatDateSlovenian(date);
  const visual = (visuals.data ?? []).find((v) => v.date === date);

  const specs = useMemo<AssetSpec[]>(
    () =>
      buildSpecs({
        date,
        daily: (daily.data ?? null) as unknown as DailyLike | null,
        cw: cwList.data ?? {},
        weekly: weekly.data?.stats ?? null,
        insights: insights.data?.insights ?? null,
        featureGame,
        quoteOverride: visual?.caption ?? null,
        visual: visual ?? null,
      }),
    [date, daily.data, cwList.data, weekly.data, insights.data, featureGame, visual],
  );

  const rawSelected = specs.find((s) => s.id === selectedId) ?? specs[0] ?? null;
  const selected = rawSelected ? applyOverride(rawSelected, overrides[rawSelected.id]) : null;

  useEffect(() => {
    if (rawSelected && !specs.some((s) => s.id === selectedId)) setSelectedId(rawSelected.id);
  }, [specs, selectedId, rawSelected]);

  useEffect(() => {
    if (rawSelected && !rawSelected.formats.includes(format)) setFormat(rawSelected.formats[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawSelected?.id]);

  // privzeta besedila (deterministična) ob menjavi assetov ali tona
  useEffect(() => {
    if (!rawSelected) return;
    const c = buildCaptions({
      kind: rawSelected.kind,
      tone,
      gameKey: rawSelected.gameKey,
      editionNumber: num,
      dateLabel,
      stats:
        rawSelected.id === "weekly"
          ? (weekly.data?.stats.perGame ?? [])
              .filter((g) => g.attempts >= 5)
              .slice(0, 5)
              .map((g) => ({ label: GAME_LABEL[g.game] ?? g.game, value: pct(g.solveRate) }))
          : undefined,
    });
    setIg(c.ig);
    setFb(c.fb);
    setAiVariants([]);
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawSelected?.id, tone, num]);

  /* --------------------------------- akcije --------------------------------- */
  const canvasFor = async (spec: AssetSpec, f: FormatKey) => {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
    const c = document.createElement("canvas");
    await renderAsset(c, spec, f);
    return c;
  };

  const save = useMutation({
    mutationFn: async (args: { spec: AssetSpec; formats: FormatKey[] }) => {
      for (const f of args.formats) {
        const c = await canvasFor(args.spec, f);
        await socialSaveAsset({
          data: {
            date,
            kind: args.spec.kind,
            gameKey: args.spec.gameKey ?? null,
            format: f,
            title: args.spec.label,
            captionIg: ig,
            captionFb: fb,
            dataUrl: c.toDataURL("image/png"),
          },
        });
      }
    },
    onSuccess: () => {
      setMsg("Shranjeno v arhiv.");
      void qc.invalidateQueries({ queryKey: ["social-assets"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });

  const ai = useMutation({
    mutationFn: () =>
      socialAiCaptions({
        data: {
          brief: `${selected?.aiContext ?? selected?.label ?? ""} Izdaja #${num}, ${dateLabel}.`,
          tone: TONE_LABEL[tone],
          variants: 3,
        },
      }),
    onSuccess: (res) => setAiVariants(res.variants),
    onError: (e: Error) => setMsg(e.message),
  });

  const fileName = (spec: AssetSpec, f: FormatKey) =>
    `top5ob5-${date}-${spec.kind}${spec.gameKey ? `-${spec.gameKey}` : ""}-${f}.png`;

  const downloadAll = async (spec: AssetSpec) => {
    for (const f of spec.formats) {
      const c = await canvasFor(spec, f);
      await downloadCanvas(c, fileName(spec, f));
      await new Promise((r) => setTimeout(r, 220));
    }
  };

  const downloadPack = async (section: AssetSpec["section"]) => {
    for (const raw of specs.filter((s) => s.section === section)) {
      const spec = applyOverride(raw, overrides[raw.id]);
      const f = spec.formats[0]!;
      const c = await canvasFor(spec, f);
      await downloadCanvas(c, fileName(spec, f));
      await new Promise((r) => setTimeout(r, 220));
    }
  };

  const setStatus = useMutation({
    mutationFn: (args: { id: string; status: string }) => socialSetAssetStatus({ data: args }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["social-assets"] }),
  });
  const del = useMutation({
    mutationFn: (id: string) => socialDeleteAsset({ data: { id } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["social-assets"] }),
  });

  const openSpec = (id: string) => {
    setSelectedId(id);
    setView("studio");
  };

  /* ---------------------------------- UI ---------------------------------- */
  return (
    <div className="space-y-5">
      <div className="admin-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-[12px] font-semibold">
          <span className="admin-eyebrow block pb-1">Datum izdaje</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="text-[12px] font-semibold">
          <span className="admin-eyebrow block pb-1">Ton besedil</span>
          <select value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
            {Object.entries(TONE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold">
          <span className="admin-eyebrow block pb-1">Izpostavljena igra</span>
          <select value={featureGame} onChange={(e) => setFeatureGame(e.target.value)}>
            {[
              "povezave",
              "casovnica",
              "vijuga",
              "odmev",
              "planinka",
              "preklop",
              "mini",
              "midi",
              "skandi",
            ].map((g) => (
              <option key={g} value={g}>
                {GAME_LABEL[g] ?? g}
              </option>
            ))}
          </select>
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                view === v.id
                  ? "bg-foreground text-background"
                  : "bg-[oklch(0.96_0.004_250)] text-[color:var(--admin-muted)]"
              }`}
            >
              {v.label}
            </button>
          ))}
          <span className="text-[12px] text-[color:var(--admin-muted)]">
            Izdaja #{num} · {dateLabel}
          </span>
        </div>
      </div>

      {msg && (
        <div className="admin-card p-3 text-[12px] font-semibold text-[color:var(--admin-accent)]">
          {msg}{" "}
          <button className="ml-2 bg-transparent underline" onClick={() => setMsg(null)}>
            zapri
          </button>
        </div>
      )}

      {view === "bulk" && (
        <BulkFactory
          startDate={date}
          weekly={weekly.data?.stats ?? null}
          featureGame={featureGame}
          onOpenDate={(d) => {
            setDate(d);
            setView("studio");
          }}
        />
      )}

      {view === "insights" && (
        <InsightsPanel
          data={(insights.data?.insights ?? null) as InsightsData | null}
          loading={insights.isLoading}
          onSelectSpec={openSpec}
          onFeature={(g) => {
            setFeatureGame(g);
            setView("studio");
          }}
        />
      )}

      {view === "studio" && (
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          {/* seznam */}
          <div className="space-y-4">
            {SECTIONS.map((sec) => {
              const items = specs.filter((s) => s.section === sec.id);
              if (!items.length) return null;
              return (
                <div key={sec.id} className="admin-card p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="admin-eyebrow">{sec.label}</div>
                    <button
                      className="flex items-center gap-1 bg-transparent text-[11px] font-semibold underline"
                      onClick={() => void downloadPack(sec.id)}
                    >
                      <Package className="h-3 w-3" /> paket
                    </button>
                  </div>
                  <ul className="space-y-1">
                    {items.map((s) => (
                      <li key={s.id}>
                        <button
                          onClick={() => setSelectedId(s.id)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[12px] font-semibold ${
                            rawSelected?.id === s.id
                              ? "bg-[color-mix(in_oklab,var(--admin-accent)_12%,transparent)] text-[var(--admin-accent)]"
                              : "hover:bg-[oklch(0.96_0.004_250)]"
                          }`}
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{ background: applyOverride(s, overrides[s.id]).accent }}
                          />
                          <span className="truncate">{s.label}</span>
                          {overrides[s.id] && (
                            <span className="ml-auto text-[10px] font-bold">urejeno</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {daily.isLoading && <div className="admin-card p-3 text-[12px]">Nalagam izdajo…</div>}
          </div>

          {/* predogled + besedila */}
          <div className="space-y-4">
            {!selected && (
              <div className="admin-card p-5 text-[13px] text-[color:var(--admin-muted)]">
                Za ta datum ni dovolj vsebine za vizuale. Najprej načrtuj uganke v koledarju.
              </div>
            )}
            {selected && rawSelected && (
              <>
                <div className="admin-card p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {selected.formats.map((f) => (
                      <button
                        key={f}
                        onClick={() => setFormat(f)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          format === f
                            ? "bg-foreground text-background"
                            : "bg-[oklch(0.96_0.004_250)] text-[color:var(--admin-muted)]"
                        }`}
                      >
                        {FORMATS[f].short}
                      </button>
                    ))}
                    <span className="text-[11px] text-[color:var(--admin-muted)]">
                      {FORMATS[format].label}
                    </span>
                    <div className="ml-auto flex flex-wrap gap-2">
                      <button
                        className="flex items-center gap-1.5 bg-[color:var(--admin-accent)] px-3 py-1.5 text-[12px] text-white"
                        onClick={async () => {
                          const c = await canvasFor(selected, format);
                          await downloadCanvas(c, fileName(selected, format));
                        }}
                      >
                        <Download className="h-3.5 w-3.5" /> PNG
                      </button>
                      <button
                        className="flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold"
                        onClick={() => void downloadAll(selected)}
                      >
                        <Download className="h-3.5 w-3.5" /> Vsi formati
                      </button>
                      <button
                        className="flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold disabled:opacity-50"
                        disabled={save.isPending}
                        onClick={() => save.mutate({ spec: selected, formats: [format] })}
                      >
                        <Save className="h-3.5 w-3.5" />{" "}
                        {save.isPending ? "Shranjujem…" : "V arhiv"}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-center rounded-lg bg-[oklch(0.97_0.004_250)] p-4">
                    <AssetPreview
                      spec={selected}
                      format={format}
                      width={format === "fb" ? 420 : 300}
                    />
                  </div>
                </div>

                <AssetEditor
                  spec={rawSelected}
                  override={overrides[rawSelected.id]}
                  onChange={(patch) =>
                    setOverrides((prev) => ({
                      ...prev,
                      [rawSelected.id]: { ...prev[rawSelected.id], ...patch },
                    }))
                  }
                  onReset={() =>
                    setOverrides((prev) => {
                      const next = { ...prev };
                      delete next[rawSelected.id];
                      return next;
                    })
                  }
                />

                <div className="admin-card space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <div className="admin-eyebrow">Besedila</div>
                    <div className="flex gap-2">
                      <button
                        className="flex items-center gap-1 bg-transparent text-[11px] font-semibold underline"
                        onClick={() => {
                          const c = buildCaptions({
                            kind: rawSelected.kind,
                            tone,
                            gameKey: rawSelected.gameKey,
                            editionNumber: num,
                            dateLabel,
                          });
                          setIg(c.ig);
                          setFb(c.fb);
                          setDirty(false);
                        }}
                      >
                        <RefreshCw className="h-3 w-3" /> predloga
                      </button>
                      <button
                        className="flex items-center gap-1 bg-transparent text-[11px] font-semibold underline disabled:opacity-50"
                        disabled={ai.isPending}
                        onClick={() => ai.mutate()}
                      >
                        <Sparkles className="h-3 w-3" /> {ai.isPending ? "Pišem…" : "AI predlogi"}
                      </button>
                    </div>
                  </div>
                  <label className="block text-[12px] font-semibold">
                    Instagram
                    <textarea
                      rows={5}
                      value={ig}
                      onChange={(e) => {
                        setIg(e.target.value);
                        setDirty(true);
                      }}
                      className="mt-1 w-full font-normal"
                    />
                    <span className="text-[11px] font-normal text-[color:var(--admin-muted)]">
                      {ig.length} znakov{dirty ? " · ročno urejeno" : ""}
                    </span>
                  </label>
                  <label className="block text-[12px] font-semibold">
                    Facebook
                    <textarea
                      rows={4}
                      value={fb}
                      onChange={(e) => {
                        setFb(e.target.value);
                        setDirty(true);
                      }}
                      className="mt-1 w-full font-normal"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      className="flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold"
                      onClick={() => void navigator.clipboard.writeText(ig)}
                    >
                      Kopiraj IG
                    </button>
                    <button
                      className="flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold"
                      onClick={() => void navigator.clipboard.writeText(fb)}
                    >
                      Kopiraj FB
                    </button>
                  </div>

                  {aiVariants.length > 0 && (
                    <div className="space-y-2 border-t border-[color:var(--admin-line)] pt-3">
                      <div className="admin-eyebrow">AI predlogi</div>
                      {aiVariants.map((v, i) => (
                        <div
                          key={i}
                          className="rounded-lg border border-[color:var(--admin-line)] p-2.5"
                        >
                          <div className="whitespace-pre-wrap text-[12px]">{v.ig}</div>
                          {v.fb && (
                            <div className="mt-1.5 whitespace-pre-wrap text-[11px] text-[color:var(--admin-muted)]">
                              FB: {v.fb}
                            </div>
                          )}
                          <button
                            className="mt-2 flex items-center gap-1 bg-transparent text-[11px] font-semibold underline"
                            onClick={() => {
                              setIg(v.ig);
                              if (v.fb) setFb(v.fb);
                              setDirty(true);
                            }}
                          >
                            <Wand2 className="h-3 w-3" /> uporabi
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* arhiv */}
      <div className="admin-card p-4">
        <div className="admin-eyebrow mb-3">Arhiv objav</div>
        {assets.isLoading && <div className="text-[12px]">Nalagam…</div>}
        {!assets.isLoading && (assets.data?.items.length ?? 0) === 0 && (
          <div className="text-[12px] text-[color:var(--admin-muted)]">Arhiv je še prazen.</div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(assets.data?.items ?? []).map((a) => (
            <div key={a.id} className="rounded-lg border border-[color:var(--admin-line)] p-2">
              {a.url ? (
                <img
                  src={a.url}
                  alt={a.title}
                  className="w-full rounded-md border"
                  loading="lazy"
                />
              ) : (
                <div className="grid h-24 place-items-center text-[11px]">brez slike</div>
              )}
              <div className="mt-2 truncate text-[12px] font-bold">{a.title}</div>
              <div className="text-[11px] text-[color:var(--admin-muted)]">
                {a.edition_date} · {FORMATS[a.format as FormatKey]?.short ?? a.format}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <select
                  value={a.status}
                  onChange={(e) => setStatus.mutate({ id: a.id, status: e.target.value })}
                  className="text-[11px]"
                >
                  <option value="pripravljeno">pripravljeno</option>
                  <option value="objavljeno">objavljeno</option>
                  <option value="arhiv">arhiv</option>
                </select>
                <button
                  className="ml-auto bg-transparent p-1 text-red-600"
                  aria-label="Izbriši"
                  onClick={() => {
                    if (window.confirm("Izbrišem vizual?")) del.mutate(a.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SocialStudioTab;
