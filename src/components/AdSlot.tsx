/**
 * Oglasni prostor (spec 5.10).
 * Okvir: 1 px --border zgoraj/spodaj, padding 10px 0 14px, eyebrow »Oglas«.
 * Velikosti: pasica 320×100 (telefon) / 728×90 (tablica+), pravokotnik 300×250.
 * Dokler Google oglasa ne napolni, je prikazan hišni Brainbolt; ko Google pošlje oglas, Brainbolt izgine.
 */
import { useEffect, useRef, useState } from "react";

const AD_CLIENT = "ca-pub-3527477776054147";
const AD_SLOTS = { banner: "1948167483", rectangle: "2507084036" } as const;

const mods = import.meta.glob("@/assets/promo/*.asset.json", { eager: true, import: "default" }) as Record<string, { url: string }>;
const pick = (suffix: string) =>
  Object.entries(mods).filter(([k]) => k.includes(suffix)).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v.url);
const MOBILE = pick("_mo."), DESKTOP = pick("_si."), RECT = pick("_kv.");
const ALT = "Brainbolt — kviz, ki prihaja kmalu";

export function AdSlot({ variant, className = "" }: { variant: "banner" | "rectangle"; className?: string }) {
  const [i, setI] = useState(0);
  const [filled, setFilled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const ins = useRef<HTMLModElement>(null);
  useEffect(() => setI(Math.floor(Math.random() * Math.max(1, RECT.length))), []);
  useEffect(() => {
    const el = ins.current;
    if (!el || el.dataset["adsbygoogleStatus"]) return;
    const obs = new MutationObserver(() => setFilled(el.getAttribute("data-ad-status") === "filled"));
    obs.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });
    try { ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []).push({}); } catch { /* ignore */ }
    return () => obs.disconnect();
  }, []);
  if (hidden && !filled) return null;
  const hide = () => setHidden(true);
  return (
    <div className={`border-y border-border pt-2.5 pb-3.5 ${className}`} data-slot={variant}>
      <p className="eyebrow text-center text-muted-foreground">Oglas</p>
      <ins ref={ins} className="adsbygoogle mx-auto" style={{ display: "block", width: "100%", maxWidth: variant === "banner" ? 728 : 300, height: filled ? undefined : 0, overflow: "hidden", marginTop: filled ? 8 : 0 }}
        data-ad-client={AD_CLIENT} data-ad-slot={AD_SLOTS[variant]} data-ad-format="auto" data-full-width-responsive="true" />
      {filled ? null : variant === "banner" ? (
        <picture className="mx-auto mt-2 block w-full max-w-[320px] md:max-w-[728px]">
          <source media="(min-width: 768px)" srcSet={DESKTOP[i % DESKTOP.length]} width={728} height={90} />
          <img onError={hide} src={MOBILE[i % MOBILE.length]} alt={ALT} width={320} height={100} loading="lazy" className="block h-auto w-full rounded-[6px]" />
        </picture>
      ) : (
        <img onError={hide} src={RECT[i % RECT.length]} alt={ALT} width={300} height={250} loading="lazy" className="mx-auto mt-2 block h-auto w-full max-w-[300px] rounded-[6px]" />
      )}
    </div>
  );
}
