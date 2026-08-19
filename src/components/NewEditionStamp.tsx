import { useEffect, useState } from "react";

/**
 * Vrstica "Dnevna izdaja · ŠT. XX" s subtilnim pečatom nove izdaje:
 * tanka črta se izriše pod glavo, številka se rahlo poveča in usede,
 * čeznjo potuje kratek lesk, pod njo za ~2 s zasije oznaka NOVA IZDAJA.
 */
export function EditionLine({
  number,
  stamp,
}: {
  number: number;
  stamp: boolean;
}) {
  const [showLabel, setShowLabel] = useState(false);

  useEffect(() => {
    if (!stamp) return;
    const t = setTimeout(() => setShowLabel(true), 250);
    const t2 = setTimeout(() => setShowLabel(false), 2600);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [stamp]);

  return (
    <div className="relative mt-4">
      {stamp && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-2 left-1/2 h-px w-24 -translate-x-1/2 bg-foreground/40 t5-stamp-rule"
        />
      )}
      <p
        data-edition-title
        className="relative inline-block text-[10px] md:text-[11px] uppercase tracking-[0.24em] text-muted-foreground"
      >
        Dnevna izdaja&nbsp;&nbsp;·&nbsp;&nbsp;
        <span className={stamp ? "t5-stamp-num inline-block text-foreground font-semibold" : undefined}>
          ŠT.&nbsp;{number}
        </span>
        {stamp && <span aria-hidden className="t5-stamp-shine" />}
      </p>
      <div className="h-4">
        {stamp && (
          <span
            className={`block text-[9px] md:text-[10px] uppercase tracking-[0.3em] text-foreground/70 transition-all duration-700 ${
              showLabel ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
            }`}
          >
            Nova izdaja
          </span>
        )}
      </div>
    </div>
  );
}
