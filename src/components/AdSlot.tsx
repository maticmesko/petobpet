/**
 * Oglasni prostor (spec 5.10).
 * Okvir: 1 px --border zgoraj/spodaj, padding 10px 0 14px, eyebrow »Oglas«.
 * Velikosti: pasica 320×100 (telefon) / 728×90 (tablica+), pravokotnik 300×250.
 * Dokler Google oglasa ne napolni, je celotno mesto skrito.
 */
import { useEffect, useRef, useState } from "react";

const AD_CLIENT = "ca-pub-3527477776054147";
const AD_SLOTS = { banner: "1948167483", rectangle: "2507084036" } as const;

export function AdSlot({ variant, className = "" }: { variant: "banner" | "rectangle"; className?: string }) {
  const [filled, setFilled] = useState(false);
  const ins = useRef<HTMLModElement>(null);
  useEffect(() => {
    const el = ins.current;
    if (!el || el.offsetWidth === 0 || el.dataset["adsbygoogleStatus"]) return;
    const obs = new MutationObserver(() => setFilled(el.getAttribute("data-ad-status") === "filled"));
    obs.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });
    try { ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []).push({}); } catch { /* ignore */ }
    return () => obs.disconnect();
  }, []);
  const google = (
    <ins ref={ins} className="adsbygoogle mx-auto mt-2" style={{ display: "block", width: "100%", maxWidth: variant === "banner" ? 728 : 300, height: filled ? undefined : 0, overflow: "hidden" }}
      data-ad-client={AD_CLIENT} data-ad-slot={AD_SLOTS[variant]} data-ad-format="auto" data-full-width-responsive="true" />
  );
  return (
    <div className={filled ? `border-y border-border pt-2.5 pb-3.5 ${className}` : ""} style={filled ? undefined : { height: 0, overflow: "hidden", margin: 0, padding: 0, border: 0 }} data-slot={variant} aria-hidden={!filled}>
      {filled && <p className="eyebrow text-center text-muted-foreground">Oglas</p>}
      {google}
    </div>
  );
}
