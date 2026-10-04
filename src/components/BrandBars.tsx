import { DAILY_GAME_KEYS, type GameKey } from "@/lib/game-config";

type Variant = "static" | "progress" | "single";

interface Props {
  variant: Variant;
  /** For "progress": set of solved daily-game keys. */
  solved?: ReadonlySet<GameKey> | GameKey[];
  /** For "single": the active game key. */
  active?: GameKey;
  /** Bar width in px (height auto-scales). */
  size?: "nav" | "sm" | "md" | "lg" | "game" | "result" | "share";
  /** Začasno skrij črtice (npr. med shared-element animacijo). */
  invisible?: boolean;
  className?: string;
}

const SIZES = {
  nav: { w: 12, h: 3, gap: 3 },
  sm: { w: 16, h: 3, gap: 5 },
  md: { w: 22, h: 4, gap: 5 },
  lg: { w: 30, h: 4, gap: 7 },
  game: { w: 0, h: 3, gap: 4 },
  result: { w: 0, h: 6, gap: 5 },
  share: { w: 22, h: 4, gap: 5 },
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
      className={`${size === "game" || size === "result" ? "flex w-full" : "inline-flex"} items-center ${className ?? ""}`}
      style={{ gap: `${s.gap}px` }}
      aria-hidden
    >
      {DAILY_GAME_KEYS.map((key) => {
        let color: string;
        if (variant === "static") {
          color = `var(--${key})`;
        } else if (variant === "progress") {
          color = solvedSet.has(key) ? `var(--${key})` : "var(--border)";
        } else {
          // single
          color = key === active ? `var(--${key})` : "var(--border)";
        }
        return (
          <span
            key={key}
            data-brand-bar={key}
            style={{
              visibility: invisible ? "hidden" : undefined,
              width: s.w === 0 ? undefined : `${s.w}px`,
              flex: s.w === 0 ? "1 1 0%" : undefined,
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
