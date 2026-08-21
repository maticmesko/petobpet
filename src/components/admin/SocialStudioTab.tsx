import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Save, Sparkles, Trash2, Wand2, RefreshCw, Package } from "lucide-react";
import { adminGetDaily, adminListDailyVisuals } from "@/lib/admin.functions";
import { adminGetCrossword, getCrosswordAvailability } from "@/lib/bonus.functions";
import {
  socialAiCaptions,
  socialDeleteAsset,
  socialListAssets,
  socialSaveAsset,
  socialSetAssetStatus,
  socialWeeklyStats,
} from "@/lib/social.functions";
import {
  ALL_FORMATS,
  CONN_COLOR,
  FORMATS,
  GAME_COLOR,
  GAME_LABEL,
  TONE_LABEL,
  type AssetSpec,
  type FormatKey,
  type Tone,
} from "@/lib/social/spec";
import { buildCaptions } from "@/lib/social/captions";
import { canvasToBlob, downloadCanvas, renderAsset } from "@/lib/social/render";
import { AssetPreview } from "./social/AssetPreview";
import { getPuzzleDate, puzzleNumber, formatDateSlovenian } from "@/lib/time";

const SECTIONS: Array<{ id: AssetSpec["section"]; label: string }> = [
  { id: "daily", label: "Dnevni paket" },
  { id: "solutions", label: "Rešitve" },
  { id: "feature", label: "Uganka za skupno reševanje" },
  { id: "weekly", label: "Tedenska statistika" },
];

function pct(x: number) {
  return `${Math.round(x * 100)} %`;
}

function mmss(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function SocialStudioTab() {
  const qc = useQueryClient();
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
      const out: Record<string, { pattern: string[]; solution: string[]; title: string } | null> = {};
      for (const [variant, id] of Object.entries(ids)) {
        if (!id) {
          out[variant] = null;
          continue;
        }
        const res = await adminGetCrossword({ data: { id } });
        const p = res.puzzle as unknown as { pattern?: string[]; solution?: string[]; title?: string } | null;
        out[variant] = p?.pattern
          ? { pattern: p.pattern, solution: p.solution ?? [], title: p.title ?? "" }
          : null;
      }
      return out;
    },
  });
  const visuals = useQuery({ queryKey: ["social-visuals"], queryFn: () => adminListDailyVisuals() });
  const weekly = useQuery({
    queryKey: ["social-weekly", date],
    queryFn: () => socialWeeklyStats({ data: { date } }),
  });
  const assets = useQuery({ queryKey: ["social-assets"], queryFn: () => socialListAssets({ data: {} }) });

  const num = puzzleNumber(date);
  const dateLabel = formatDateSlovenian(date);
  const visual = (visuals.data ?? []).find((v) => v.date === date);

  /* ------------------------- gradnja specifikacij ------------------------- */
  const specs = useMemo<AssetSpec[]>(() => {
    const d = daily.data;
    const list: AssetSpec[] = [];
    if (!d) return list;

    const has = {
      povezave: d.povezave.length > 0,
      casovnica: d.casovnica.length > 0,
      vijuga: Boolean(d.wend),
      planinka: Boolean(d.zip),
      odmev: Boolean(d.odmev),
    };
    const cw = cwList.data ?? {};

    const games: Array<{ name: string; color: string }> = [
      { name: "Povezave", color: GAME_COLOR.povezave! },
      { name: "Časovnica", color: GAME_COLOR.casovnica! },
      { name: "Vijuga", color: GAME_COLOR.vijuga! },
      { name: "Odmev", color: GAME_COLOR.odmev! },
      { name: "Planinka", color: GAME_COLOR.planinka! },
    ];

    /* --- dnevni paket --- */
    list.push({
      id: "launch",
      section: "daily",
      label: "Izdaja je zunaj",
      kind: "launch",
      accent: "#141414",
      eyebrow: `Izdaja #${num}`,
      headline: "Pet novih ugank je pripravljenih.",
      sub: `${dateLabel} · vsak dan ob 5.00`,
      footnote: `#${num}`,
      art: { type: "gameList", games },
      formats: ALL_FORMATS,
      aiContext: `Nova dnevna izdaja #${num} (${dateLabel}) s petimi ugankami.`,
    });

    if (has.povezave) {
      list.push({
        id: "teaser",
        section: "daily",
        label: "Napovednik (Povezave)",
        kind: "teaser",
        gameKey: "povezave",
        accent: GAME_COLOR.povezave!,
        eyebrow: "Danes v Povezavah",
        headline: "Štiri skupine. Šestnajst besed.",
        sub: "Ali jih znaš razvrstiti brez namiga?",
        footnote: `#${num}`,
        art: { type: "wordGrid", words: d.povezave.flatMap((g) => g.words).slice(0, 16) },
        formats: ["story", "square", "feed"],
        aiContext: "Napovednik današnjih Povezav — brez razkritja skupin.",
      });
    }

    const quoteText =
      visual?.caption ??
      ((d.quote as unknown as { text?: string } | null)?.text ?? null);
    if (quoteText) {
      list.push({
        id: "editorial",
        section: "daily",
        label: "Misel dneva",
        kind: "editorial",
        accent: "#141414",
        eyebrow: "Misel dneva",
        headline: " ",
        sub: undefined,
        footnote: dateLabel,
        art: { type: "quote", text: quoteText },
        formats: ["story", "square", "feed"],
        aiContext: `Misel dneva: „${quoteText}“`,
      });
    }

    list.push({
      id: "community",
      section: "daily",
      label: "Anketa za skupnost",
      kind: "community",
      accent: GAME_COLOR.casovnica!,
      eyebrow: "Vprašanje dneva",
      headline: "Katera te je danes najbolj ustavila?",
      footnote: `#${num}`,
      art: { type: "poll", options: ["Povezave", "Časovnica", "Vijuga", "Odmev", "Planinka"] },
      formats: ["story", "square"],
      aiContext: "Anketa: katera od petih iger je bila danes najtežja.",
    });

    /* --- rešitve --- */
    if (has.povezave) {
      list.push({
        id: "sol-povezave",
        section: "solutions",
        label: "Rešitev · Povezave",
        kind: "solution",
        gameKey: "povezave",
        accent: GAME_COLOR.povezave!,
        eyebrow: "Rešitev · Povezave",
        headline: `Izdaja #${num}`,
        footnote: dateLabel,
        art: {
          type: "povezaveGroups",
          groups: d.povezave.map((g) => ({
            name: g.theme,
            words: g.words,
            color: CONN_COLOR[g.color] ?? GAME_COLOR.povezave!,
          })),
        },
        formats: ["square", "story", "feed"],
        aiContext: "Objava rešitve današnjih Povezav.",
      });
    }
    if (has.casovnica) {
      list.push({
        id: "sol-casovnica",
        section: "solutions",
        label: "Rešitev · Časovnica",
        kind: "solution",
        gameKey: "casovnica",
        accent: GAME_COLOR.casovnica!,
        eyebrow: "Rešitev · Časovnica",
        headline: d.casovnica[0]?.category ?? `Izdaja #${num}`,
        footnote: dateLabel,
        art: {
          type: "timeline",
          ordered: true,
          items: [...d.casovnica].sort((a, b) => a.year - b.year).map((i) => ({ label: i.label, year: i.year })),
        },
        formats: ["story", "feed", "square"],
        aiContext: "Objava rešitve današnje Časovnice.",
      });
    }
    if (d.wend) {
      list.push({
        id: "sol-vijuga",
        section: "solutions",
        label: "Rešitev · Vijuga",
        kind: "solution",
        gameKey: "vijuga",
        accent: GAME_COLOR.vijuga!,
        eyebrow: "Rešitev · Vijuga",
        headline: d.wend.theme,
        sub: d.wend.words.map((w) => w.word).join(" · "),
        footnote: dateLabel,
        art: { type: "letterGrid", grid: d.wend.grid, paths: d.wend.words.map((w) => w.path) },
        formats: ["square", "story", "feed"],
        aiContext: `Rešitev Vijuge, tema ${d.wend.theme}.`,
      });
    }
    if (d.zip) {
      list.push({
        id: "sol-planinka",
        section: "solutions",
        label: "Rešitev · Planinka",
        kind: "solution",
        gameKey: "planinka",
        accent: GAME_COLOR.planinka!,
        eyebrow: "Rešitev · Planinka",
        headline: d.zip.peak_name || `Izdaja #${num}`,
        footnote: dateLabel,
        art: {
          type: "peakGrid",
          size: d.zip.size,
          cells: d.zip.points,
          path: d.zip.solution,
        },
        formats: ["square", "story"],
        aiContext: `Rešitev Planinke, vrh ${d.zip.peak_name}.`,
      });
    }
    if (d.odmev) {
      list.push({
        id: "sol-odmev",
        section: "solutions",
        label: "Rešitev · Odmev",
        kind: "solution",
        gameKey: "odmev",
        accent: GAME_COLOR.odmev!,
        eyebrow: "Rešitev · Odmev",
        headline: "Današnja skladba",
        footnote: dateLabel,
        art: { type: "song", title: d.odmev.title, artist: d.odmev.artist },
        formats: ["story", "square"],
        aiContext: `Rešitev Odmeva: ${d.odmev.title} — ${d.odmev.artist}.`,
      });
    }
    if (d.flux) {
      list.push({
        id: "sol-preklop",
        section: "solutions",
        label: "Današnji Preklop",
        kind: "solution",
        gameKey: "preklop",
        accent: GAME_COLOR.preklop!,
        eyebrow: "Preklop",
        headline: "Začetno stanje plošče",
        sub: "Cilj: vse luči ugasnjene.",
        footnote: dateLabel,
        art: {
          type: "lightsGrid",
          rows: Array.from({ length: d.flux.size }, (_, r) =>
            Array.from({ length: d.flux.size }, (_, c) => d.flux.initial[r * d.flux.size + c] === true),
          ),
        },
        formats: ["square", "story"],
        aiContext: "Današnja plošča Preklopa.",
      });
    }
    for (const v of ["mini", "midi", "skandi"] as const) {
      const c = cw[v];
      if (!c) continue;
      list.push({
        id: `sol-${v}`,
        section: "solutions",
        label: `Rešitev · ${GAME_LABEL[v]}`,
        kind: "solution",
        gameKey: v,
        accent: GAME_COLOR[v]!,
        eyebrow: `Rešitev · ${GAME_LABEL[v]}`,
        headline: c.title || `Izdaja #${num}`,
        footnote: dateLabel,
        art: { type: "crossword", pattern: c.pattern, solution: c.solution },
        formats: ["square", "story", "feed"],
        aiContext: `Rešitev križanke ${GAME_LABEL[v]}.`,
      });
    }

    /* --- uganka za skupno reševanje --- */
    const fg = featureGame;
    const accent = GAME_COLOR[fg] ?? "#141414";
    let featureArt: AssetSpec["art"] | undefined;
    let revealArt: AssetSpec["art"] | undefined;
    if (fg === "povezave" && has.povezave) {
      featureArt = { type: "wordGrid", words: d.povezave.flatMap((g) => g.words) };
      revealArt = {
        type: "povezaveGroups",
        groups: d.povezave.map((g) => ({
          name: g.theme,
          words: g.words,
          color: CONN_COLOR[g.color] ?? accent,
        })),
      };
    } else if (fg === "casovnica" && has.casovnica) {
      featureArt = { type: "timeline", ordered: false, items: d.casovnica.map((i) => ({ label: i.label })) };
      revealArt = {
        type: "timeline",
        ordered: true,
        items: [...d.casovnica].sort((a, b) => a.year - b.year).map((i) => ({ label: i.label, year: i.year })),
      };
    } else if (fg === "vijuga" && d.wend) {
      featureArt = { type: "letterGrid", grid: d.wend.grid };
      revealArt = { type: "letterGrid", grid: d.wend.grid, paths: d.wend.words.map((w) => w.path) };
    } else if (fg === "planinka" && d.zip) {
      featureArt = { type: "peakGrid", size: d.zip.size, cells: d.zip.points };
      revealArt = { type: "peakGrid", size: d.zip.size, cells: d.zip.points, path: d.zip.solution };
    } else if (cw[fg]) {
      featureArt = { type: "crossword", pattern: cw[fg]!.pattern };
      revealArt = { type: "crossword", pattern: cw[fg]!.pattern, solution: cw[fg]!.solution };
    }
    if (featureArt) {
      list.push({
        id: "feature",
        section: "feature",
        label: `Igrajmo skupaj · ${GAME_LABEL[fg] ?? fg}`,
        kind: "feature",
        gameKey: fg,
        accent,
        eyebrow: "Igrajmo skupaj",
        headline: `Današnja ${GAME_LABEL[fg] ?? fg}`,
        sub: "Rešitev napiši v komentar.",
        footnote: `#${num}`,
        art: featureArt,
        formats: ["square", "story", "feed"],
        aiContext: `Poziv k skupnemu reševanju igre ${GAME_LABEL[fg] ?? fg}.`,
      });
      list.push({
        id: "feature-reveal",
        section: "feature",
        label: `Razkritje · ${GAME_LABEL[fg] ?? fg}`,
        kind: "feature_reveal",
        gameKey: fg,
        accent,
        eyebrow: "Razkritje",
        headline: "Tako se je izšlo.",
        footnote: dateLabel,
        art: revealArt,
        formats: ["square", "story"],
        aiContext: `Razkritje rešitve igre ${GAME_LABEL[fg] ?? fg}.`,
      });
    }

    /* --- tedenska statistika --- */
    const w = weekly.data?.stats;
    if (w) {
      const measured = w.perGame.filter((g) => g.attempts >= 5);
      list.push({
        id: "weekly",
        section: "weekly",
        label: "Teden v številkah",
        kind: "weekly",
        accent: "#141414",
        eyebrow: "Teden v številkah",
        headline: "Kako ste reševali ta teden.",
        sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
        footnote: `${w.players} igralcev`,
        art: {
          type: "stats",
          rows: measured.slice(0, 6).map((g) => ({
            label: `${GAME_LABEL[g.game] ?? g.game} · ${mmss(g.medianMs)}`,
            value: pct(g.solveRate),
            pct: g.solveRate * 100,
          })),
        },
        formats: ["feed", "story", "square"],
        aiContext: `Tedenska statistika: ${measured
          .map((g) => `${GAME_LABEL[g.game] ?? g.game} ${pct(g.solveRate)}`)
          .join(", ")}. Najtežja: ${w.hardest ? (GAME_LABEL[w.hardest.game] ?? w.hardest.game) : "—"}.`,
      });
      list.push({
        id: "weekly-55",
        section: "weekly",
        label: "5/5 ta teden",
        kind: "weekly",
        accent: GAME_COLOR.planinka!,
        eyebrow: "Popolna izdaja",
        headline: "Petkrat pet.",
        sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
        footnote: "5/5",
        art: {
          type: "bigNumber",
          value: String(w.fiveOfFive),
          caption: "krat je bila ta teden izdaja rešena v celoti — vseh pet iger.",
        },
        formats: ["story", "square", "feed"],
        aiContext: `Ta teden je bilo ${w.fiveOfFive} popolnih izdaj 5/5.`,
      });
      if (w.peakHour) {
        list.push({
          id: "weekly-hour",
          section: "weekly",
          label: "Najbolj priljubljena ura",
          kind: "weekly",
          accent: GAME_COLOR.odmev!,
          eyebrow: "Ura reševanja",
          headline: "Takrat reševalnice zaživijo.",
          sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
          footnote: "po ljubljanskem času",
          art: {
            type: "bigNumber",
            value: `${String(w.peakHour.hour).padStart(2, "0")}.00`,
            caption: `${pct(w.peakHour.share)} vseh reševanj se začne v tej uri.`,
          },
          formats: ["story", "square"],
          aiContext: `Največ reševanj se začne ob ${w.peakHour.hour}.00.`,
        });
      }
    }

    return list;
  }, [daily.data, cwList.data, weekly.data, visual?.caption, featureGame, num, dateLabel]);

  const selected = specs.find((s) => s.id === selectedId) ?? specs[0] ?? null;

  useEffect(() => {
    if (selected && !specs.some((s) => s.id === selectedId)) setSelectedId(selected.id);
  }, [specs, selectedId, selected]);

  useEffect(() => {
    if (selected && !selected.formats.includes(format)) setFormat(selected.formats[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  // privzeta besedila (deterministična) ob menjavi assetov ali tona
  useEffect(() => {
    if (!selected) return;
    const c = buildCaptions({
      kind: selected.kind,
      tone,
      gameKey: selected.gameKey,
      editionNumber: num,
      dateLabel,
      stats:
        selected.id === "weekly"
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
  }, [selected?.id, tone, num]);

  /* --------------------------------- akcije --------------------------------- */
  const canvasFor = async (spec: AssetSpec, f: FormatKey) => {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
    const c = document.createElement("canvas");
    renderAsset(c, spec, f);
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

  const downloadAll = async (spec: AssetSpec) => {
    for (const f of spec.formats) {
      const c = await canvasFor(spec, f);
      downloadCanvas(c, `top5ob5-${date}-${spec.kind}${spec.gameKey ? `-${spec.gameKey}` : ""}-${f}.png`);
      await new Promise((r) => setTimeout(r, 220));
    }
  };

  const downloadPack = async (section: AssetSpec["section"]) => {
    for (const spec of specs.filter((s) => s.section === section)) {
      const f = spec.formats[0]!;
      const c = await canvasFor(spec, f);
      downloadCanvas(c, `top5ob5-${date}-${spec.kind}${spec.gameKey ? `-${spec.gameKey}` : ""}-${f}.png`);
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
          <span className="admin-eyebrow block pb-1">Uganka za skupno reševanje</span>
          <select value={featureGame} onChange={(e) => setFeatureGame(e.target.value)}>
            {["povezave", "casovnica", "vijuga", "planinka", "mini", "midi", "skandi"].map((g) => (
              <option key={g} value={g}>
                {GAME_LABEL[g] ?? g}
              </option>
            ))}
          </select>
        </label>
        <div className="ml-auto text-[12px] text-[color:var(--admin-muted)]">
          Izdaja #{num} · {dateLabel}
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
                          selected?.id === s.id
                            ? "bg-[color-mix(in_oklab,var(--admin-accent)_12%,transparent)] text-[var(--admin-accent)]"
                            : "hover:bg-[oklch(0.96_0.004_250)]"
                        }`}
                      >
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.accent }} />
                        <span className="truncate">{s.label}</span>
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
          {selected && (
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
                  <span className="text-[11px] text-[color:var(--admin-muted)]">{FORMATS[format].label}</span>
                  <div className="ml-auto flex flex-wrap gap-2">
                    <button
                      className="flex items-center gap-1.5 bg-[color:var(--admin-accent)] px-3 py-1.5 text-[12px] text-white"
                      onClick={async () => {
                        const c = await canvasFor(selected, format);
                        downloadCanvas(
                          c,
                          `top5ob5-${date}-${selected.kind}${selected.gameKey ? `-${selected.gameKey}` : ""}-${format}.png`,
                        );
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
                      <Save className="h-3.5 w-3.5" /> {save.isPending ? "Shranjujem…" : "V arhiv"}
                    </button>
                  </div>
                </div>
                <div className="flex justify-center rounded-lg bg-[oklch(0.97_0.004_250)] p-4">
                  <AssetPreview spec={selected} format={format} width={format === "fb" ? 420 : 300} />
                </div>
              </div>

              <div className="admin-card space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <div className="admin-eyebrow">Besedila</div>
                  <div className="flex gap-2">
                    <button
                      className="flex items-center gap-1 bg-transparent text-[11px] font-semibold underline"
                      onClick={() => {
                        const c = buildCaptions({
                          kind: selected.kind,
                          tone,
                          gameKey: selected.gameKey,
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
                      <div key={i} className="rounded-lg border border-[color:var(--admin-line)] p-2.5">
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
                <img src={a.url} alt={a.title} className="w-full rounded-md border" loading="lazy" />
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
