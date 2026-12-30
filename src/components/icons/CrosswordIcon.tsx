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
  const n = variant === "midi" ? 5 : 3;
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
    // 3×3, črno središče, eno polje v --mini.
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        cells.push(
          rect(
            r,
            c,
            r === 1 && c === 1
              ? "currentColor"
              : r === 0 && c === 0
                ? "var(--mini)"
                : "var(--card)",
          ),
        );
  } else if (variant === "midi") {
    // 5×5, štiri črna polja, dve v --midi.
    const black = new Set(["1,1", "1,3", "3,1", "3,3"]);
    const accent = new Set(["0,0", "0,1"]);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++) {
        const k = `${r},${c}`;
        cells.push(
          rect(r, c, black.has(k) ? "currentColor" : accent.has(k) ? "var(--midi)" : "var(--card)"),
        );
      }
  } else {
    // 3×3, tri polja gesel v --skandi z belimi puščicami → ↓.
    const clue: Record<string, "H" | "V"> = { "0,0": "H", "0,2": "V", "2,0": "H" };
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const k = `${r},${c}`;
        const dir = clue[k];
        cells.push(rect(r, c, dir ? "var(--skandi)" : "var(--card)"));
        if (dir) {
          const cx = c * cell + cell / 2;
          const cy = r * cell + cell / 2;
          const a = 2.6;
          cells.push(
            <polygon
              key={`${k}-a`}
              fill="var(--card)"
              points={
                dir === "H"
                  ? `${cx - a},${cy - a} ${cx + a},${cy} ${cx - a},${cy + a}`
                  : `${cx - a},${cy - a} ${cx + a},${cy - a} ${cx},${cy + a}`
              }
            />,
          );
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
