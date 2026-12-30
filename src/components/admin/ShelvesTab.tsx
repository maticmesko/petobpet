import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminGetShelves, adminSaveShelves } from "@/lib/shelves.functions";
import { getArchiveRange } from "@/lib/archive.functions";
import {
  SHELF_GAMES,
  SHELF_GAME_NAMES,
  GENERATED_GAMES,
  autoTitle,
  puzzleTitle,
  type ShelfGame,
  type ShelvesConfig,
  type Collection,
} from "@/lib/shelves";
import { getPuzzleDate } from "@/lib/time";

function shift(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86_400_000).toISOString().slice(0, 10);
}
const uid = () => Math.random().toString(36).slice(2, 10);
const input = "rounded-lg border border-border bg-background px-3 py-1.5 text-xs";

export function ShelvesTab() {
  const qc = useQueryClient();
  const today = getPuzzleDate();
  const [span, setSpan] = useState(60);
  const from = shift(today, -span);
  const cfgQ = useQuery({ queryKey: ["admin-shelves"], queryFn: () => adminGetShelves() });
  const arch = useQuery({
    queryKey: ["admin-shelves-archive", from, today],
    queryFn: () => getArchiveRange({ data: { from, to: today } }),
  });
  const [cfg, setCfg] = useState<ShelvesConfig | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [game, setGame] = useState<ShelfGame>("povezave");
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [dragC, setDragC] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    if (cfgQ.data && !cfg) {
      setCfg(cfgQ.data);
      setActive(cfgQ.data.collections[0]?.id ?? null);
    }
  }, [cfgQ.data, cfg]);

  const save = useMutation({
    mutationFn: (c: ShelvesConfig) => adminSaveShelves({ data: { config: c } }),
    onSuccess: (v) => {
      setCfg(v);
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["shelves-config"] });
      toast.success("Zbirke shranjene.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Shranjevanje ni uspelo."),
  });

  const archTitles = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of arch.data?.days ?? [])
      for (const g of d.games) if (g.title) m.set(`${g.key}:${d.date}`, g.title);
    return m;
  }, [arch.data]);

  const days = useMemo(() => {
    const out: string[] = [];
    if (GENERATED_GAMES.includes(game)) {
      for (let i = 0; i <= span; i++) out.push(shift(today, -i));
      return out;
    }
    for (const d of [...(arch.data?.days ?? [])].reverse())
      if (!d.future && d.games.some((g) => g.key === game)) out.push(d.date);
    return out;
  }, [arch.data, game, span, today]);

  if (!cfg) return <div className="p-4 text-xs text-muted-foreground">Nalagam…</div>;
  const update = (next: ShelvesConfig) => {
    setCfg(next);
    setDirty(true);
  };
  const col = cfg.collections.find((c) => c.id === active) ?? null;
  const patchCol = (p: Partial<Collection>) =>
    col &&
    update({
      ...cfg,
      collections: cfg.collections.map((c) => (c.id === col.id ? { ...c, ...p } : c)),
    });
  const nameOf = (g: string, d: string) => puzzleTitle(cfg, g, d, archTitles.get(`${g}:${d}`));
  const setTitle = (g: string, d: string, t: string) => {
    const titles = { ...cfg.titles };
    if (t.trim()) titles[`${g}:${d}`] = t;
    else delete titles[`${g}:${d}`];
    update({ ...cfg, titles });
  };
  const inCol = (g: string, d: string) => !!col?.items.some((i) => i.game === g && i.date === d);
  const shelfNames = [...new Set(cfg.collections.map((c) => c.shelf).filter(Boolean))];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="font-bold">Police & zbirke</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Zbirke se prikažejo na naslovnici kot kartice, združene po imenu police. Brez
            vklopljenih zbirk se pokažejo samodejne police iz arhiva.
          </p>
        </div>
        <button
          disabled={!dirty || save.isPending}
          onClick={() => save.mutate(cfg)}
          className="rounded-lg bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
        >
          {save.isPending ? "Shranjujem…" : dirty ? "Shrani spremembe" : "Shranjeno"}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Seznam zbirk */}
        <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
          <button
            onClick={() => {
              const c: Collection = {
                id: uid(),
                shelf: shelfNames[0] ?? "Zbirke",
                kicker: "Zbirka",
                title: "Nova zbirka",
                enabled: true,
                items: [],
              };
              update({ ...cfg, collections: [...cfg.collections, c] });
              setActive(c.id);
            }}
            className="w-full rounded-lg border border-dashed border-border px-3 py-2 text-xs font-bold"
          >
            + Nova zbirka
          </button>
          {cfg.collections.length === 0 && (
            <p className="p-2 text-xs text-muted-foreground">Še ni zbirk.</p>
          )}
          {cfg.collections.map((c, i) => (
            <div
              key={c.id}
              draggable
              onDragStart={() => setDragC(i)}
              onDragOver={(e) => e.preventDefault()}
              onDragEnd={() => setDragC(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragC !== null && dragC !== i) {
                  const l = [...cfg.collections];
                  const [m] = l.splice(dragC, 1);
                  l.splice(i, 0, m);
                  update({ ...cfg, collections: l });
                }
                setDragC(null);
              }}
              className={`flex cursor-grab items-center gap-2 rounded-lg border px-2 py-2 text-xs ${dragC === i ? "opacity-40" : ""} ${c.id === active ? "border-foreground" : "border-border"}`}
            >
              <span aria-hidden className="text-muted-foreground">
                ⠿
              </span>
              <button className="min-w-0 flex-1 text-left" onClick={() => setActive(c.id)}>
                <div className="truncate font-bold">{c.title || "Brez naslova"}</div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {c.shelf} · {c.items.length} ugank{c.enabled ? "" : " · izklopljeno"}
                </div>
              </button>
            </div>
          ))}
        </div>

        {/* Urejanje zbirke */}
        <div className="space-y-4">
          {col && (
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-[11px] font-bold">
                  Polica
                  <input
                    list="shelf-names"
                    className={`${input} mt-1 w-full`}
                    value={col.shelf}
                    onChange={(e) => patchCol({ shelf: e.target.value })}
                  />
                  <datalist id="shelf-names">
                    {shelfNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </label>
                <label className="text-[11px] font-bold">
                  Nadnaslov
                  <input
                    className={`${input} mt-1 w-full`}
                    value={col.kicker}
                    onChange={(e) => patchCol({ kicker: e.target.value })}
                    placeholder="ZBIRKA"
                  />
                </label>
                <label className="text-[11px] font-bold">
                  Ime zbirke
                  <input
                    className={`${input} mt-1 w-full`}
                    value={col.title}
                    onChange={(e) => patchCol({ title: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={col.enabled}
                    onChange={(e) => patchCol({ enabled: e.target.checked })}
                  />{" "}
                  Prikaži na naslovnici
                </label>
                <button
                  className="ml-auto text-destructive"
                  onClick={() => {
                    if (confirm("Izbrišem zbirko?")) {
                      update({
                        ...cfg,
                        collections: cfg.collections.filter((c) => c.id !== col.id),
                      });
                      setActive(null);
                    }
                  }}
                >
                  Izbriši zbirko
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Primi vrstico in jo povleci na novo mesto.</span>
                <button
                  disabled={col.items.length < 2}
                  className="rounded-lg border border-border px-3 py-1 font-bold text-foreground disabled:opacity-30"
                  onClick={() => {
                    const l = [...col.items];
                    for (let i = l.length - 1; i > 0; i--) {
                      const j = Math.floor(Math.random() * (i + 1));
                      [l[i], l[j]] = [l[j], l[i]];
                    }
                    patchCol({ items: l });
                  }}
                >
                  ⤮ Premešaj
                </button>
              </div>
              <div className="divide-y divide-border rounded-lg border border-border">
                {col.items.length === 0 && (
                  <p className="p-3 text-xs text-muted-foreground">
                    Dodaj uganke iz seznama spodaj.
                  </p>
                )}
                {col.items.map((it, i) => (
                  <div
                    key={`${it.game}:${it.date}`}
                    draggable
                    onDragStart={(e) => {
                      setDrag(i);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOver(i);
                    }}
                    onDragEnd={() => {
                      setDrag(null);
                      setOver(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (drag !== null && drag !== i) {
                        const l = [...col.items];
                        const [m] = l.splice(drag, 1);
                        l.splice(i, 0, m);
                        patchCol({ items: l });
                      }
                      setDrag(null);
                      setOver(null);
                    }}
                    className={`flex cursor-grab items-center gap-2 px-3 py-1.5 text-xs active:cursor-grabbing ${drag === i ? "opacity-40" : ""} ${over === i && drag !== i ? "bg-muted" : ""}`}
                  >
                    <span aria-hidden className="text-muted-foreground">
                      ⠿
                    </span>
                    <span className="w-24 shrink-0 font-bold">{SHELF_GAME_NAMES[it.game]}</span>
                    <span className="w-24 shrink-0 tabular-nums text-muted-foreground">
                      {it.date}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{nameOf(it.game, it.date)}</span>
                    <button
                      aria-label="Odstrani"
                      onClick={() => patchCol({ items: col.items.filter((_, j) => j !== i) })}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Izbirnik ugank + imena */}
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-auto text-sm font-bold">Uganke in njihova imena</h3>
              <select
                className={input}
                value={game}
                onChange={(e) => setGame(e.target.value as ShelfGame)}
              >
                {SHELF_GAMES.map((g) => (
                  <option key={g} value={g}>
                    {SHELF_GAME_NAMES[g]}
                  </option>
                ))}
              </select>
              <select
                className={input}
                value={span}
                onChange={(e) => setSpan(Number(e.target.value))}
              >
                {[30, 60, 120, 365].map((n) => (
                  <option key={n} value={n}>
                    Zadnjih {n} dni
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Vsaka uganka ima ime. Prazno polje pomeni privzeto ime (uredniški naslov ali samodejno
              ime). Vpiši svoje, da ga prepišeš.
            </p>
            <div className="max-h-[560px] divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {arch.isLoading && <p className="p-3 text-xs text-muted-foreground">Nalagam…</p>}
              {!arch.isLoading && days.length === 0 && (
                <p className="p-3 text-xs text-muted-foreground">V tem obdobju ni ugank.</p>
              )}
              {days.map((d) => {
                const fallback =
                  archTitles.get(`${game}:${d}`) || autoTitle(game, d) || SHELF_GAME_NAMES[game];
                const added = inCol(game, d);
                return (
                  <div key={d} className="flex items-center gap-2 px-3 py-1.5 text-xs">
                    <span className="w-24 shrink-0 tabular-nums text-muted-foreground">
                      {d}
                      {d === today ? " · danes" : ""}
                    </span>
                    <input
                      className={`${input} min-w-0 flex-1`}
                      placeholder={fallback}
                      value={cfg.titles[`${game}:${d}`] ?? ""}
                      onChange={(e) => setTitle(game, d, e.target.value)}
                    />
                    <button
                      disabled={!col}
                      onClick={() =>
                        col &&
                        patchCol({
                          items: added
                            ? col.items.filter((i) => !(i.game === game && i.date === d))
                            : [...col.items, { game, date: d }],
                        })
                      }
                      className={`w-24 shrink-0 rounded-lg px-2 py-1.5 font-bold disabled:opacity-30 ${added ? "bg-foreground text-background" : "border border-border"}`}
                    >
                      {added ? "✓ V zbirki" : "+ Dodaj"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
