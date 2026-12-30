import {
  billingProblems,
  isPurchasable,
  OFFER_KEYS,
  type BillingConfig,
  type OfferConfig,
  type OfferKey,
  type PromoConfig,
} from "@/lib/promo-config";

const inp = "rounded border bg-background px-2 py-1 text-sm";
/** Glavno stikalo naročnine in povezava ponudb s cenami v Paddlu. */
export function BillingSection({
  cfg,
  onChange,
}: {
  cfg: PromoConfig;
  onChange: (c: PromoConfig) => void;
}) {
  const b = cfg.billing,
    missing = billingProblems(cfg);
  const set = (patch: Partial<BillingConfig>) => onChange({ ...cfg, billing: { ...b, ...patch } });
  const offer = (k: OfferKey, patch: Partial<OfferConfig>) =>
    onChange({ ...cfg, offers: { ...cfg.offers, [k]: { ...cfg.offers[k], ...patch } } });
  return (
    <section className="rounded border p-4">
      <h2 className="font-bold">Naročnina</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Dokler je izklopljena, so vse igre, arhiv in statistika odprti, igralci pa naročnine nikjer
        ne vidijo.
      </p>
      <label className="mt-3 flex items-center gap-2 text-sm font-bold">
        <input
          type="checkbox"
          className="size-4"
          checked={b.enabled}
          disabled={!b.enabled && missing.length > 0}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        Naročnina je vklopljena
      </label>
      {missing.length > 0 && (
        <p className="mt-1 text-xs text-destructive">Pred vklopom manjka: {missing.join(", ")}.</p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs">
          Okolje
          <select
            className={inp}
            value={b.environment}
            onChange={(e) => set({ environment: e.target.value as BillingConfig["environment"] })}
          >
            <option value="sandbox">Preizkusno (sandbox)</option>
            <option value="live">Pravo (live)</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs">
          Javni ključ Stripa (pk_…)
          <input
            className={inp}
            value={b.publishableKey ?? ""}
            onChange={(e) => set({ publishableKey: e.target.value.trim() })}
            placeholder="pk_live_…"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={b.lockArchive}
            onChange={(e) => set({ lockArchive: e.target.checked })}
          />
          Arhiv je za naročnike
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={b.lockStats}
            onChange={(e) => set({ lockStats: e.target.checked })}
          />
          Podrobna statistika je za naročnike
        </label>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-bold">Cene in kuponi v Stripu</summary>
        <p className="mt-1 text-xs text-muted-foreground">
          Osnovna ponudba potrebuje obe ceni. Akcija potrebuje svoji ceni ali popust na osnovno
          ceno, sicer se igralcem ne pokaže. Preizkus (7 dni) uporabi osnovni ceni. Letni/mesečni
          kupon velja samo za tisti paket.
        </p>
        <div className="mt-2 space-y-2">
          {OFFER_KEYS.filter((k) => k !== "freeweek" && k !== "oglas").map((k) => (
            <div
              key={k}
              className="grid items-end gap-2 border-t pt-2 sm:grid-cols-[150px_1fr_1fr_1fr_1fr_1fr]"
            >
              <span className="text-sm">
                <b>{cfg.offers[k].label}</b>
                <span className="block text-xs text-muted-foreground">
                  {isPurchasable(cfg, k) ? "povezana" : "ni povezana"}
                </span>
              </span>
              <label className="grid gap-1 text-xs">
                Letna cena
                <input
                  className={inp}
                  placeholder="price_…"
                  value={cfg.offers[k].yearPriceId}
                  onChange={(e) => offer(k, { yearPriceId: e.target.value.trim() })}
                />
              </label>
              <label className="grid gap-1 text-xs">
                Mesečna cena
                <input
                  className={inp}
                  placeholder="price_…"
                  value={cfg.offers[k].monthPriceId}
                  onChange={(e) => offer(k, { monthPriceId: e.target.value.trim() })}
                />
              </label>
              {k !== "osnovno" && (
                <label className="grid gap-1 text-xs">
                  Kupon (oba)
                  <input
                    className={inp}
                    placeholder="ID kupona"
                    value={cfg.offers[k].discountId}
                    onChange={(e) => offer(k, { discountId: e.target.value.trim() })}
                  />
                </label>
              )}
              {k !== "osnovno" && (
                <label className="grid gap-1 text-xs">
                  Kupon letni
                  <input
                    className={inp}
                    placeholder="ID kupona"
                    value={cfg.offers[k].yearDiscountId ?? ""}
                    onChange={(e) => offer(k, { yearDiscountId: e.target.value.trim() })}
                  />
                </label>
              )}
              {k !== "osnovno" && (
                <label className="grid gap-1 text-xs">
                  Kupon mesečni
                  <input
                    className={inp}
                    placeholder="ID kupona"
                    value={cfg.offers[k].monthDiscountId ?? ""}
                    onChange={(e) => offer(k, { monthDiscountId: e.target.value.trim() })}
                  />
                </label>
              )}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
