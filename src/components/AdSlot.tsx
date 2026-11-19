/**
 * Oglasni prostor (spec 5.10).
 * Okvir: 1 px --border zgoraj/spodaj, padding 10px 0 14px, eyebrow »Oglas«.
 * Velikosti: pasica 320×100 (telefon) / 728×90 (tablica+), pravokotnik 300×250.
 * Kreative: hišni oglasi Brainbolt; ob vsakem obisku se naključno izbere ena.
 */
import { useEffect, useState } from "react";

const mods = import.meta.glob("@/assets/promo/*.asset.json", { eager: true, import: "default" }) as Record<string, { url: string }>;
const pick = (suffix: string) =>
  Object.entries(mods).filter(([k]) => k.includes(suffix)).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v.url);
const MOBILE = pick("_mo."), DESKTOP = pick("_si."), RECT = pick("_kv.");
const ALT = "Brainbolt — kviz, ki prihaja kmalu";

export function AdSlot({ variant, className = "" }: { variant: "banner" | "rectangle"; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => setI(Math.floor(Math.random() * Math.max(1, RECT.length))), []);
  return (
    <div className={`border-y border-border pt-2.5 pb-3.5 ${className}`} data-slot={variant}>
      <p className="eyebrow text-center text-muted-foreground">Oglas</p>
      {variant === "banner" ? (
        <picture className="mx-auto mt-2 block w-full max-w-[320px] md:max-w-[728px]">
          <source media="(min-width: 768px)" srcSet={DESKTOP[i % DESKTOP.length]} width={728} height={90} />
          <img onError={(e) => ((e.currentTarget.closest("[data-slot]") as HTMLElement).style.display = "none")} src={MOBILE[i % MOBILE.length]} alt={ALT} width={320} height={100} loading="lazy" className="block h-auto w-full rounded-[6px]" />
        </picture>
      ) : (
        <img onError={(e) => ((e.currentTarget.closest("[data-slot]") as HTMLElement).style.display = "none")} src={RECT[i % RECT.length]} alt={ALT} width={300} height={250} loading="lazy" className="mx-auto mt-2 block h-auto w-full max-w-[300px] rounded-[6px]" />
      )}
    </div>
  );
}
