import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminGetPromoConfig, adminSavePromoConfig } from "@/lib/promo.functions";
import {
  OFFER_KEYS,
  OFFER_TRIGGER,
  isOfferLive,
  isXmasLive,
  isHalloweenLive,
  type GameAccess,
  type OfferKey,
  type OfferMode,
  type PromoConfig,
} from "@/lib/promo-config";
import { BillingSection } from "@/components/admin/BillingSection";
import { getPuzzleDate } from "@/lib/time";
import {
  ALL_ADVENT_GAMES,
  ADVENT_GAMES,
  GENERATED_ADVENT,
  adventDate,
  type AdventGame,
} from "@/lib/advent";

const MODE_LABEL: Record<OfferMode, string> = {
  off: "Izklopljeno",
  auto: "Samodejno (po datumih)",
  force: "Vklopljeno zdaj",
};
const GAMES: Array<[string, string]> = [
  ["nit", "Rdeča nit"],
  ["stopnice", "Stopnice"],
  ["sestavljanka", "Sestavljanka"],
  ["kraljice", "Kraljice"],
  ["flux", "Preklop"],
  ["mini", "Mini križanka"],
  ["midi", "Midi križanka"],
  ["skandi", "Vikend skandinavka"],
  ["puscice", "Puščice"],
  ["cvetober", "Cvetober"],
  ["lestvica", "Lestvica"],
  ["mozaik", "Mozaik"],
  ["sudoku", "Sudoku"],
];
const ACCESS_LABEL: Record<GameAccess, string> = {
  free: "Brezplačno",
  sub: "Za naročnike",
  hidden: "Skrito",
};
const inp = "rounded border bg-background px-2 py-1 text-sm";

export function PromoTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["promo-admin"], queryFn: () => adminGetPromoConfig() });
  const [cfg, setCfg] = useState<PromoConfig | null>(null);
  const [sel, setSel] = useState<OfferKey>("sezona");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (q.data && !cfg) setCfg(q.data);
  }, [q.data, cfg]);
  const save = useMutation({
    mutationFn: (c: PromoConfig) => adminSavePromoConfig({ data: { config: c } }),
    onSuccess: (c) => {
      setCfg(c);
      setMsg("Shranjeno.");
      qc.invalidateQueries({ queryKey: ["promo"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  if (!cfg) return <p className="text-sm text-muted-foreground">Nalagam …</p>;
  const today = getPuzzleDate();
  const off = cfg.offers[sel];
  const setOff = (patch: Partial<typeof off>) =>
    setCfg({ ...cfg, offers: { ...cfg.offers, [sel]: { ...off, ...patch } } });

  return (
    <div className="space-y-8">
      <BillingSection cfg={cfg} onChange={setCfg} />
      <section>
        <h2 className="font-bold">Ponudbe in akcije</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Klikni akcijo za urejanje. »Samodejno« velja v izbranem obdobju, »Vklopljeno zdaj« takoj.
          Igralci akcije vidijo šele, ko je naročnina vklopljena.
        </p>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1">Akcija</th>
              <th>Kdaj</th>
              <th>Cene</th>
              <th>Stanje</th>
            </tr>
          </thead>
          <tbody>
            {OFFER_KEYS.map((k) => {
              const c = cfg.offers[k];
              const live = isOfferLive(c, today);
              return (
                <tr
                  key={k}
                  onClick={() => setSel(k)}
                  className={`cursor-pointer border-t ${sel === k ? "bg-muted" : ""}`}
                >
                  <td className="py-2 font-bold">{c.label}</td>
                  <td className="text-xs text-muted-foreground">{OFFER_TRIGGER[k]}</td>
                  <td className="text-xs tabular-nums">
                    {c.yearPrice || "—"} / {c.monthPrice || "—"}
                  </td>
                  <td className="text-xs">
                    {live ? "● Aktivna" : c.mode === "auto" ? "Načrtovana" : "Izklopljena"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-4 grid gap-3 rounded border p-4 sm:grid-cols-2">
          <h3 className="font-bold sm:col-span-2">Urejanje: {off.label}</h3>
          <label className="grid gap-1 text-xs">
            Stanje
            <select
              className={inp}
              value={off.mode}
              onChange={(e) => setOff({ mode: e.target.value as OfferMode })}
            >
              {(Object.keys(MODE_LABEL) as OfferMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABEL[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            Ime akcije
            <input
              className={inp}
              value={off.label}
              onChange={(e) => setOff({ label: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Značka (npr. −50 %)
            <input
              className={inp}
              value={off.badge}
              onChange={(e) => setOff({ badge: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Opomba pod ceno
            <input
              className={inp}
              value={off.note}
              onChange={(e) => setOff({ note: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Letna cena
            <input
              className={inp}
              value={off.yearPrice}
              onChange={(e) => setOff({ yearPrice: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Mesečna cena
            <input
              className={inp}
              value={off.monthPrice}
              onChange={(e) => setOff({ monthPrice: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Od
            <input
              type="date"
              className={inp}
              value={off.from ?? ""}
              onChange={(e) => setOff({ from: e.target.value || null })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Do
            <input
              type="date"
              className={inp}
              value={off.to ?? ""}
              onChange={(e) => setOff({ to: e.target.value || null })}
            />
          </label>
        </div>
      </section>

      <section>
        <h2 className="font-bold">Božični / adventni način</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Samodejno velja od 17. novembra do 26. decembra; adventni koledar se odpira od 1. do 24.
          decembra. Izklopljeno = stran je natanko taka kot prej. Trenutno:{" "}
          {isXmasLive(cfg, today) ? "vklopljen" : "izklopljen"}.
        </p>
        <select
          className={`${inp} mt-2`}
          value={cfg.xmas}
          onChange={(e) => setCfg({ ...cfg, xmas: e.target.value as OfferMode })}
        >
          <option value="auto">Samodejno (17. 11. – 26. 12.)</option>
          <option value="force">Vklopljeno zdaj</option>
          <option value="off">Izklopljeno</option>
        </select>
      </section>

      <section>
        <h2 className="font-bold">Adventni koledar · bonus igre</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Za vsak dan izberi bonus igro. Kraljice, Puščice in Sudoku se sestavijo same. Za Povezave,
          Časovnico, Vijugo, Planinko ali Preklop najprej pripravi uganko v zalogi, jo načrtuj na
          izbran datum in ta datum vpiši tu.{" "}
          <a className="underline" href="/advent?debug=1" target="_blank" rel="noreferrer">
            Predogled 1.–24. 12. →
          </a>
        </p>
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => {
            const slot = cfg.advent[String(d)];
            const game = (slot?.game ?? ADVENT_GAMES[(d - 1) % 3].key) as AdventGame;
            const set = (patch: Partial<{ game: string; date: string | null }>) =>
              setCfg({
                ...cfg,
                advent: {
                  ...cfg.advent,
                  [String(d)]: { game, date: slot?.date ?? null, ...patch },
                },
              });
            const needsDate = !GENERATED_ADVENT.includes(game);
            return (
              <div key={d} className="flex items-center gap-2 rounded border px-2 py-1.5 text-xs">
                <span className="w-8 font-bold tabular-nums">{d}.</span>
                <select
                  className={inp}
                  value={game}
                  onChange={(e) => set({ game: e.target.value })}
                >
                  {ALL_ADVENT_GAMES.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  className={inp}
                  value={slot?.date ?? ""}
                  placeholder={adventDate(d)}
                  onChange={(e) => set({ date: e.target.value || null })}
                />
                {needsDate && !slot?.date && (
                  <span className="text-destructive">vpiši datum uganke</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="font-bold">Noč čarovnic (Halloween)</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Samodejno velja od 28. oktobra do 2. novembra. Izklopljeno = stran je natanko taka kot
          prej. Trenutno: {isHalloweenLive(cfg, today) ? "vklopljen" : "izklopljen"}.
        </p>
        <select
          className={`${inp} mt-2`}
          value={cfg.halloween}
          onChange={(e) => setCfg({ ...cfg, halloween: e.target.value as OfferMode })}
        >
          <option value="auto">Samodejno (28. 10. – 2. 11.)</option>
          <option value="force">Vklopljeno zdaj</option>
          <option value="off">Izklopljeno</option>
        </select>
      </section>

      <section>
        <h2 className="font-bold">Dostop do dodatnih iger</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Dnevne igre vklapljaš in izklapljaš v zavihku Vidnost. »Za naročnike« velja šele, ko je
          naročnina vklopljena.
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {GAMES.map(([k, name]) => (
            <label
              key={k}
              className="flex items-center justify-between gap-3 rounded border px-3 py-2 text-sm"
            >
              {name}
              <select
                className={inp}
                value={cfg.games[k] ?? "free"}
                onChange={(e) =>
                  setCfg({ ...cfg, games: { ...cfg.games, [k]: e.target.value as GameAccess } })
                }
              >
                {(Object.keys(ACCESS_LABEL) as GameAccess[]).map((a) => (
                  <option key={a} value={a}>
                    {ACCESS_LABEL[a]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          onClick={() => save.mutate(cfg)}
          disabled={save.isPending}
          className="rounded bg-foreground px-4 py-2 text-sm font-bold text-background"
        >
          {save.isPending ? "Shranjujem …" : "Shrani vse"}
        </button>
        {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}
