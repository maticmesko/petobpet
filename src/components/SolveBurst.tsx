import { useEffect } from "react";

/**
 * Kratka animacija ob uspešno rešeni uganki.
 * Zavrti se takoj po rešitvi; ko se konča, sledi "bravo" banner.
 */
export const SOLVE_BURST_MS = 1300;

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
    <div className="t5-burst pointer-events-none fixed inset-0 z-40 grid place-items-center">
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
          className="t5-pop grid size-24 place-items-center rounded-full"
          style={{
            backgroundColor: color,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="44"
            height="44"
            fill="none"
            stroke="var(--primary-foreground)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 13l5 5L20 6" />
          </svg>
        </span>
      </div>
    </div>
  );
}
