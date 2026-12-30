import { useEffect, useState } from "react";
import { formatDateSlovenian } from "@/lib/time";

/**
 * Vrstica datuma in številke izdaje s subtilnim pečatom NOVA IZDAJA.
 */
export function EditionLine({
  date,
  number,
  stamp,
}: {
  date: string;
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
    <div className="relative mt-3">
      <p
        data-edition-title
        className="relative inline-block font-serif text-[16px] italic text-muted-foreground md:text-[17px]"
      >
        <span>
          {(() => {
            const s = formatDateSlovenian(date);
            return s.charAt(0).toUpperCase() + s.slice(1);
          })()}{" "}
          {date.slice(0, 4)}
        </span>
        &nbsp;·&nbsp;
        <span
          className={
            stamp ? "t5-stamp-num inline-block font-bold text-foreground not-italic" : undefined
          }
        >
          št.&nbsp;{number}
        </span>
        {stamp && <span aria-hidden className="t5-stamp-shine" />}
      </p>
      <div className="absolute inset-x-0 top-full">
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
