import { DAILY_GAME_KEYS, type GameKey } from "@/lib/game-config";

type Variant = "static" | "progress" | "single";

interface Props {
  variant: Variant;
  /** For "progress": set of solved daily-game keys. */
  solved?: ReadonlySet<GameKey> | GameKey[];
  /** For "single": the active game key. */
  active?: GameKey;
  /** Bar width in px (height auto-scales). */
  size?: "sm" | "md" | "lg";
  /** Začasno skrij črtice (npr. med shared-element animacijo). */
  invisible?: boolean;
  className?: string;
}

const SIZES = {
  sm: { w: 14, h: 3, gap: 6 },
  md: { w: 20, h: 3, gap: 8 },
  lg: { w: 28, h: 4, gap: 10 },
};

/** Peterček barvnih črt — glavni znak znamke Top5ob5. */
export function BrandBars({ variant, solved, active, size = "md", invisible, className }: Props) {
  const s = SIZES[size];
  const solvedSet = solved
    ? solved instanceof Set
      ? solved
      : new Set(solved)
    : new Set<GameKey>();

  return (
    <div
      className={`inline-flex items-center ${className ?? ""}`}
      style={{ gap: `${s.gap}px` }}
      aria-hidden
    >
      {DAILY_GAME_KEYS.map((key) => {
        let color: string;
        if (variant === "static") {
          color = `var(--${key})`;
        } else if (variant === "progress") {
          color = solvedSet.has(key) ? `var(--${key})` : "var(--muted)";
        } else {
          // single
          color = key === active ? `var(--${key})` : "var(--muted)";
        }
        return (
          <span
            key={key}
            data-brand-bar={key}
            style={{
              visibility: invisible ? "hidden" : undefined,
              width: `${s.w}px`,
              height: `${s.h}px`,
              backgroundColor: color,
              borderRadius: "2px",
              transition: "background-color 300ms ease",
            }}
          />
        );
      })}
    </div>
  );
}
