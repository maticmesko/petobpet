import type { CrosswordVariant } from "@/lib/crossword/types";
import { ICON_FRAME } from "@/components/icons/GameIcon";

interface Props {
  variant: CrosswordVariant;
  size?: number;
  className?: string;
}

/** Enotna debelina mrežnih črt za vse tri križanke (v enotah viewBoxa 30×30). */
const CELL_STROKE = 1;

/**
 * Ikonice križank v isti družini kot GameIcon:
 * zunanji okvir riše skupni `ICON_FRAME` (enaka obroba kot pri igrah),
 * v notranjosti je samo mreža z enotno debelino črt.
 */
export function CrosswordIcon({ variant, size = 44, className }: Props) {
  const border = ICON_FRAME.border(size);
  const pad = ICON_FRAME.padding(size);
  const n = variant === "midi" ? 7 : 5;
  const box = 30;
  const cell = box / n;

  const cells: React.ReactNode[] = [];
  const rect = (r: number, c: number, fill: string) => (
    <rect
      key={`${r},${c}`}
      x={c * cell}
      y={r * cell}
      width={cell}
      height={cell}
      fill={fill}
      stroke="currentColor"
      strokeWidth={CELL_STROKE}
    />
  );

  if (variant === "mini") {
    const accent = new Set(["1,2", "2,1", "2,2", "2,3", "3,2"]);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++)
        cells.push(rect(r, c, accent.has(`${r},${c}`) ? "var(--mini)" : "var(--card)"));
  } else if (variant === "midi") {
    const black = new Set(["0,2", "1,4", "2,1", "4,3", "5,2", "6,5"]);
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < 7; c++)
        cells.push(
          rect(
            r,
            c,
            r === 3 ? "var(--midi)" : black.has(`${r},${c}`) ? "currentColor" : "var(--card)",
          ),
        );
  } else {
    const black = new Set(["0,4", "3,4", "4,0"]);
    const accent = new Set(["2,1", "2,2", "2,3"]);
    const clue: Record<string, "H" | "V"> = {
      "0,1": "H",
      "1,1": "V",
      "2,0": "H",
      "3,3": "V",
      "4,4": "H",
    };
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const key = `${r},${c}`;
        cells.push(
          rect(
            r,
            c,
            accent.has(key) ? "var(--skandi)" : black.has(key) ? "currentColor" : "var(--card)",
          ),
        );
        const dir = clue[key];
        if (dir) {
          const cx = c * cell + cell / 2;
          const cy = r * cell + cell / 2;
          cells.push(
            <polygon
              key={`${key}-a`}
              points={
                dir === "H"
                  ? `${cx - 1.1},${cy - 1.4} ${cx + 1.4},${cy} ${cx - 1.1},${cy + 1.4}`
                  : `${cx - 1.4},${cy - 1.1} ${cx + 1.4},${cy - 1.1} ${cx},${cy + 1.4}`
              }
              fill="currentColor"
            />,
          );
        }
      }
    }
  }

  return (
    <span
      aria-hidden
      className={`block shrink-0 bg-card ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        border: `${border}px solid currentColor`,
        borderRadius: ICON_FRAME.radius(size),
        padding: pad,
        boxSizing: "border-box",
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`-0.5 -0.5 ${box + 1} ${box + 1}`}
        fill="none"
        aria-hidden
        style={{ display: "block" }}
      >
        {cells}
      </svg>
    </span>
  );
}
