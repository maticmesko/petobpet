/**
 * Oglasni prostor (spec 5.10).
 * Okvir: 1 px --border zgoraj/spodaj, padding 10px 0 14px, eyebrow »Oglas«.
 * Velikosti: pasica 320×100 (telefon) / 728×90 (tablica+), pravokotnik 300×250.
 * Dokler Google oglasa ne napolni, je prikazan hišni Brainbolt; ko Google pošlje oglas, ga prekrije.
 * Googlov element leži nad hišnim oglasom v okvirju stalne velikosti, zato nikoli ne doda prazne višine.
 * Naročnik oglasov ne vidi; Googlov oglas zahtevamo šele, ko je stanje naročnine znano.
 * Brez data-ad-format="auto": ta na telefonu rezervira visok prostor, še preden ima oglas.
 */
import { useEffect, useRef, useState } from "react";
import { useAccess } from "@/lib/billing/use-access";

const AD_CLIENT = "ca-pub-3527477776054147";
const AD_SLOTS = { banner: "1948167483", rectangle: "2507084036" } as const;

const mods = import.meta.glob("@/assets/promo/*.asset.json", {
  eager: true,
  import: "default",
}) as Record<string, { url: string }>;
const pick = (suffix: string) =>
  Object.entries(mods)
    .filter(([k]) => k.includes(suffix))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v.url);
const MOBILE = pick("_mo."),
  DESKTOP = pick("_si."),
  RECT = pick("_kv.");
const BOX = {
  banner: "h-[100px] max-w-[320px] md:h-[90px] md:max-w-[728px]",
  rectangle: "h-[250px] max-w-[300px]",
} as const;
const ALT = "Brainbolt — kviz, ki prihaja kmalu";

export function AdSlot({
  variant,
  className = "",
}: {
  variant: "banner" | "rectangle";
  className?: string;
}) {
  const [i, setI] = useState(0);
  const { ready, subscribed } = useAccess();
  const [visible, setVisible] = useState(false);
  const active = visible && ready && !subscribed;
  const [filled, setFilled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ins = useRef<HTMLModElement>(null);
  useEffect(() => setI(Math.floor(Math.random() * Math.max(1, RECT.length))), []);
  // Googlov element dodamo šele, ko je prostor viden: en push napolni prvi prosti <ins> na strani,
  // zato bi skrita postavitev (npr. računalniška na telefonu) pobrala zahtevo vidni.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const obs = new ResizeObserver(() => {
      if (el.offsetWidth === 0) return;
      obs.disconnect();
      setVisible(true);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    const el = ins.current;
    if (!el) return;
    const obs = new MutationObserver(() =>
      setFilled(el.getAttribute("data-ad-status") === "filled"),
    );
    obs.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });
    if (!el.dataset["adsbygoogleStatus"] && !el.dataset["requested"]) {
      el.dataset["requested"] = "1";
      try {
        ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []).push({});
      } catch {
        /* ignore */
      }
    }
    return () => obs.disconnect();
  }, [active]);
  if (subscribed || (hidden && !filled)) return null;
  const hide = () => setHidden(true);
  const img = "mx-auto block h-auto max-h-full w-auto max-w-full rounded-[6px]";
  return (
    <div className={`border-y border-border pt-2.5 pb-3.5 ${className}`} data-slot={variant}>
      <p className="eyebrow text-center text-muted-foreground">Oglas</p>
      <div
        ref={box}
        className={`relative mx-auto mt-2 flex w-full items-center overflow-hidden ${BOX[variant]}`}
      >
        {filled ? null : variant === "banner" ? (
          <picture className="mx-auto block">
            <source
              media="(min-width: 768px)"
              srcSet={DESKTOP[i % DESKTOP.length]}
              width={728}
              height={90}
            />
            <img
              onError={hide}
              src={MOBILE[i % MOBILE.length]}
              alt={ALT}
              width={320}
              height={100}
              loading="lazy"
              className={img}
            />
          </picture>
        ) : (
          <img
            onError={hide}
            src={RECT[i % RECT.length]}
            alt={ALT}
            width={300}
            height={250}
            loading="lazy"
            className={img}
          />
        )}
        {active && (
          <ins
            ref={ins}
            className="adsbygoogle absolute inset-0 h-full w-full"
            style={{ display: "block", visibility: filled ? "visible" : "hidden" }}
            data-ad-client={AD_CLIENT}
            data-ad-slot={AD_SLOTS[variant]}
            data-full-width-responsive="false"
          />
        )}
      </div>
    </div>
  );
}
