import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPromoConfig } from "@/lib/promo.functions";
import { activePriceOffer, DEFAULT_PROMO } from "@/lib/promo-config";
import { getPuzzleDate } from "@/lib/time";
import puscice from "@/assets/icons/puscice.svg.asset.json";
import cvetober from "@/assets/icons/cvetober.png.asset.json";
import lestvica from "@/assets/icons/lestvica.png.asset.json";
import mozaik from "@/assets/icons/mozaik.png.asset.json";
import kraljice from "@/assets/icons/kraljice.svg.asset.json";
import { PREKLOP_ICON_URL } from "@/assets/icons";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";

/** Upcoming extra games from prototype v4 (EXTRA list); shared by homepage rows and the offer sheet. */
export const UPCOMING_GAMES = [
  { key: "puscice", name: "Puščice", meta: "18 × 18 · nova plošča vsak dan · ~8 min", icon: puscice.url },
  { key: "cvetober", name: "Cvetober", meta: "7 črk · satovje · ~10 min", icon: cvetober.url },
  { key: "lestvica", name: "Lestvica", meta: "Pet mest · ~3 min", icon: lestvica.url },
  { key: "mozaik", name: "Mozaik", meta: "30 ploščic · ~4 min", icon: mozaik.url },
  { key: "sudoku", name: "Sudoku", meta: "6 × 6 ali 9 × 9 · ~5–12 min", icon: null },
] as const;

export type OfferContext = { ctx: "banner" } | { ctx: "game"; key: string; name: string };

export function SudokuGlyph({ size = 36 }: { size?: number }) {
  return (
    <div
      aria-hidden
      className="grid shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-[6px] border-2 border-foreground font-serif text-[12px] font-bold leading-none"
      style={{ width: size, height: size }}
    >
      <div className="grid place-items-center border-b border-r border-foreground">3</div>
      <div className="grid place-items-center border-b border-foreground text-primary-foreground" style={{ background: "var(--sudoku)" }}>6</div>
      <div className="grid place-items-center border-r border-foreground" />
      <div className="grid place-items-center">1</div>
    </div>
  );
}

export function LockGlyph() {
  return (
    <span title="Za naročnike" aria-label="Za naročnike" className="flex w-4 flex-col items-center">
      <span className="h-[6px] w-[7px] rounded-t-[6px] border-2 border-b-0 border-muted-foreground" />
      <span className="h-[10px] w-[14px] rounded-[3px] bg-muted-foreground" />
    </span>
  );
}

const iconCls = "block object-contain dark:[filter:invert(1)_hue-rotate(180deg)]";

export function OfferSheet({ open, context, onClose }: { open: boolean; context: OfferContext; onClose: () => void }) {
  const [plan, setPlan] = useState<"year" | "month">("year");
  const [notice, setNotice] = useState(false);
  const promo = useQuery({ queryKey: ["promo"], queryFn: () => getPromoConfig(), staleTime: 60_000 });
  useEffect(() => {
    if (!open) return;
    setNotice(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;

  const game = context.ctx === "game" ? UPCOMING_GAMES.find((g) => g.key === context.key) : undefined;
  const title = context.ctx === "game" ? `${context.name} je za naročnike` : "Odkleni vse igre";
  const deal = activePriceOffer(promo.data ?? DEFAULT_PROMO, getPuzzleDate());
  const isBase = deal === (promo.data ?? DEFAULT_PROMO).offers.osnovno;
  const plans = [
    { key: "year" as const, title: "Letno", price: deal.yearPrice || "29,99 €", per: "na leto", note: isBase ? "2,50 € na mesec · prihraniš 16 %" : deal.note || deal.label, badge: isBase ? "Najugodneje" : deal.badge || "Najugodneje" },
    { key: "month" as const, title: "Mesečno", price: deal.monthPrice || "2,99 €", per: "na mesec", note: "Prekličeš kadarkoli" },
  ];
  const sel = plans.find((p) => p.key === plan)!;
  const strip = [
    ...UPCOMING_GAMES.slice(0, 4).map((g) => <img key={g.key} src={g.icon!} alt="" className={`h-7 w-7 ${iconCls}`} />),
    <img key="kr" src={kraljice.url} alt="" className={`h-7 w-7 ${iconCls}`} />,
    <CrosswordIcon key="mini" variant="mini" size={28} className="text-foreground" />,
    <CrosswordIcon key="midi" variant="midi" size={28} className="text-foreground" />,
    <CrosswordIcon key="skandi" variant="skandi" size={28} className="text-foreground" />,
    <img key="pr" src={PREKLOP_ICON_URL} alt="" className={`h-7 w-7 ${iconCls}`} />,
    <div key="sud" className="grid h-[22px] w-[22px] place-items-center rounded-[5px] border-2 border-foreground font-serif text-[13px] font-black" style={{ color: "var(--sudoku)" }}>9</div>,
  ];

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Zapri" className="absolute inset-0 h-full w-full cursor-default" style={{ background: "var(--dim)" }} onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[94%] w-full max-w-[600px] flex-col gap-4 overflow-y-auto rounded-t-[20px] border-t border-border bg-background px-5 pb-7 pt-3 md:bottom-1/2 md:max-w-[520px] md:translate-y-1/2 md:rounded-[20px]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <div />
          <div className="h-1 w-9 rounded-[2px] bg-border" />
          <button onClick={onClose} aria-label="Zapri" className="justify-self-end text-[22px] leading-none">×</button>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          {context.ctx === "game" && (
            <div className="grid h-16 w-16 place-items-center rounded-[14px]" style={{ background: `var(--${game?.key ?? "sudoku"}-soft)` }}>
              {game?.icon ? <img src={game.icon} alt="" className={`h-[46px] w-[46px] ${iconCls}`} /> : <span className="font-serif text-[34px] font-black" style={{ color: "var(--sudoku)" }}>6</span>}
            </div>
          )}
          <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Top5ob5 · Vse igre</div>
          <h2 className="text-balance font-serif text-[28px] font-black leading-[1.1] tracking-[-0.02em]">{title}</h2>
          <p className="max-w-[320px] text-pretty text-[15px] leading-[1.45]">Pet ugank dneva ostane brezplačnih. Naročnina odklene vse ostalo:</p>
          {context.ctx === "banner" && (
            <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
              {strip.map((el, i) => <div key={i} className="grid h-[30px] w-[30px] place-items-center">{el}</div>)}
            </div>
          )}
        </div>
        {context.ctx === "banner" && (
          <ul className="flex flex-col gap-2.5 border-t border-border pt-3.5">
            {["Vse igre: Cvetober, Kraljice, križanke, Sudoku in ostale", "Celoten arhiv: odigraj katerokoli uganko iz preteklih dni", "Podrobna statistika: porazdelitev, rekordi, koledar in vsaka igra posebej"].map((t) => (
              <li key={t} className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-2.5 text-[14px] leading-[1.4]">
                <span className="text-[15px] font-black leading-[1.3]">✓</span><span className="text-pretty">{t}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2.5" role="radiogroup">
          {plans.map((p) => {
            const on = plan === p.key;
            return (
              <button key={p.key} role="radio" aria-checked={on} onClick={() => setPlan(p.key)}
                className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] bg-card text-left"
                style={{ border: on ? "2px solid var(--foreground)" : "1px solid var(--border)", padding: on ? "13px 15px" : "14px 16px" }}>
                <span className="grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ background: on ? "var(--foreground)" : "transparent" }} />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-bold">{p.title}</span>
                    {p.badge && <span className="rounded-[6px] bg-foreground px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-background">{p.badge}</span>}
                  </span>
                  <span className="mt-0.5 block text-pretty text-[13px] text-muted-foreground">{p.note}</span>
                </span>
                <span className="text-right">
                  <span className="block font-serif text-[20px] font-black leading-none tabular-nums">{p.price}</span>
                  <span className="mt-[3px] block text-[12px] text-muted-foreground">{p.per}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button onClick={() => setNotice(true)} className="rounded-[10px] border-[1.5px] border-foreground bg-foreground p-[14.5px] text-center text-[16px] font-bold text-background active:opacity-80">
          Naroči se · {sel.price} {sel.per}
        </button>
        {notice && <p role="status" className="-mt-2 text-center text-[13px] text-muted-foreground">Naročnina bo na voljo kmalu.</p>}
        <div className="flex flex-col items-center gap-2 text-center">
          <button onClick={() => setNotice(true)} className="text-[14px] font-bold underline underline-offset-[3px]">Že imam naročnino</button>
          <p className="max-w-[320px] text-pretty text-[12px] leading-[1.45] text-muted-foreground">Naročnina se samodejno podaljša. Prekličeš jo lahko kadarkoli v nastavitvah računa.</p>
        </div>
      </div>
    </div>
  );
}
