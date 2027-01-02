import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Kratka animacija ob uspešno rešeni uganki: krog v barvi igre, valovi in
 * kljukica, ki se nariše. Barva kljukice se prilagodi svetlosti barve igre.
 */
export const SOLVE_BURST_MS = 1300;

const INK = "#1a1a1a";
const PAPER = "#ffffff";

/** Relativna svetlost barve (WCAG) iz računane CSS barve, npr. »rgb(12, 34, 56)«. */
export function luminance(css: string): number | null {
  const m = css.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Temna ali svetla kljukica — kar ima na podlagi večji kontrast. */
export function checkColorFor(css: string): string {
  const L = luminance(css);
  if (L === null) return PAPER;
  const contrastInk = (L + 0.05) / (0.0103 + 0.05);
  const contrastPaper = 1.05 / (L + 0.05);
  return contrastInk > contrastPaper ? INK : PAPER;
}

export function SolveBurst({
  color,
  onDone,
}: {
  /** CSS barva igre, npr. var(--povezave) */
  color: string;
  onDone?: () => void;
}) {
  const disc = useRef<HTMLSpanElement>(null);
  const [check, setCheck] = useState(PAPER);

  useLayoutEffect(() => {
    if (!disc.current) return;
    setCheck(checkColorFor(getComputedStyle(disc.current).backgroundColor));
  }, [color]);

  useEffect(() => {
    const t = setTimeout(() => onDone?.(), SOLVE_BURST_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const node = (
    <div
      data-solve-burst
      className="t5-burst pointer-events-none fixed inset-0 z-[60] grid place-items-center"
    >
      <div className="relative grid place-items-center">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="t5-ring absolute rounded-full border-[6px]"
            style={{
              width: 120,
              height: 120,
              borderColor: color,
              animationDelay: `${i * 120}ms`,
            }}
          />
        ))}
        <span
          ref={disc}
          className="t5-pop grid size-24 place-items-center rounded-full"
          style={{
            backgroundColor: color,
            boxShadow: check === INK ? "inset 0 0 0 2px rgba(26,26,26,.12)" : undefined,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="46"
            height="46"
            fill="none"
            stroke={check}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path className="t5-check-draw" d="M4 13l5 5L20 6" pathLength={1} />
          </svg>
        </span>
      </div>
    </div>
  );
  // V body, da ga ne odreže ali premakne nobena postavitev igre.
  return typeof document === "undefined" ? node : createPortal(node, document.body);
}
