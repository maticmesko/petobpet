import { useEffect } from "react";

/**
 * Kratka animacija ob uspešno rešeni uganki.
 * Zavrti se takoj po rešitvi; ko se konča, sledi "bravo" banner.
 */
export const SOLVE_BURST_MS = 1100;

export function SolveBurst({
  color,
  onDone,
}: {
  /** CSS barva igre, npr. var(--game-povezave) */
  color: string;
  onDone?: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), SOLVE_BURST_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center">
      <div className="relative grid place-items-center">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute rounded-full border-2"
            style={{
              width: 96,
              height: 96,
              borderColor: color,
              animation: `sbRing 900ms cubic-bezier(0.2,0.7,0.3,1) ${i * 140}ms both`,
            }}
          />
        ))}
        <span
          className="grid place-items-center rounded-full"
          style={{
            width: 84,
            height: 84,
            backgroundColor: color,
            animation: "sbPop 700ms cubic-bezier(0.34,1.56,0.64,1) both",
          }}
        >
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13l5 5L20 6" style={{ strokeDasharray: 30, animation: "sbCheck 420ms ease-out 220ms both" }} />
          </svg>
        </span>
      </div>
      <style>{`
        @keyframes sbPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1);opacity:1}}
        @keyframes sbRing{0%{transform:scale(.5);opacity:.6}100%{transform:scale(2.4);opacity:0}}
        @keyframes sbCheck{from{stroke-dashoffset:30}to{stroke-dashoffset:0}}
      `}</style>
    </div>
  );
}
