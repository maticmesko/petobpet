import type { CrosswordVariant } from "@/lib/crossword/types";

interface Props {
  variant: CrosswordVariant;
  size?: number;
  className?: string;
}

/**
 * Ikonice križank v isti družini kot GameIcon:
 *  - viewBox 44×44, zunanji zaobljen kvadrat (rx=10),
 *  - stroke-width 2.5 (currentColor = črno),
 *  - točno en barvni poudarek v var(--mini|--midi|--skandi).
 */
export function CrosswordIcon({ variant, size = 44, className }: Props) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 44 44",
    className,
    "aria-hidden": true as const,
  };
  const Frame = (
    <rect
      x="1.25"
      y="1.25"
      width="41.5"
      height="41.5"
      rx="10"
      fill="white"
      stroke="currentColor"
      strokeWidth="2.5"
    />
  );

  if (variant === "mini") {
    // Mreža 5×5 z barvnim križem v sredini.
    const cell = 5.6;
    const x0 = 8;
    const y0 = 8;
    const accent = new Set(["1,2", "2,1", "2,2", "2,3", "3,2"]);
    const cells = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        cells.push(
          <rect
            key={`${r},${c}`}
            x={x0 + c * cell}
            y={y0 + r * cell}
            width={cell}
            height={cell}
            fill={accent.has(`${r},${c}`) ? "var(--mini)" : "white"}
            stroke="currentColor"
            strokeWidth="1.4"
          />,
        );
      }
    }
    return (
      <svg {...props} fill="none">
        {Frame}
        {cells}
      </svg>
    );
  }

  if (variant === "midi") {
    // Mreža 7×7 s črnimi polji in eno barvno vrstico.
    const cell = 4;
    const x0 = 8;
    const y0 = 8;
    const black = new Set(["0,2", "1,4", "2,1", "4,3", "5,2", "6,5"]);
    const cells = [];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isAccent = r === 3;
        const isBlack = black.has(`${r},${c}`);
        cells.push(
          <rect
            key={`${r},${c}`}
            x={x0 + c * cell}
            y={y0 + r * cell}
            width={cell}
            height={cell}
            fill={isAccent ? "var(--midi)" : isBlack ? "currentColor" : "white"}
            stroke="currentColor"
            strokeWidth="1.1"
          />,
        );
      }
    }
    return (
      <svg {...props} fill="none">
        {Frame}
        {cells}
      </svg>
    );
  }

  // Skandinavka — mreža s puščicami in barvnim geslom.
  const cell = 5.6;
  const x0 = 8;
  const y0 = 8;
  const black = new Set(["0,4", "3,4", "4,0"]);
  const accent = new Set(["2,1", "2,2", "2,3"]);
  const clue: Record<string, "H" | "V"> = {
    "0,1": "H",
    "1,1": "V",
    "2,0": "H",
    "3,3": "V",
    "4,4": "H",
  };
  const cells = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const key = `${r},${c}`;
      cells.push(
        <rect
          key={key}
          x={x0 + c * cell}
          y={y0 + r * cell}
          width={cell}
          height={cell}
          fill={accent.has(key) ? "var(--skandi)" : black.has(key) ? "currentColor" : "white"}
          stroke="currentColor"
          strokeWidth="1.4"
        />,
      );
      const dir = clue[key];
      if (dir) {
        const cx = x0 + c * cell + cell / 2;
        const cy = y0 + r * cell + cell / 2;
        cells.push(
          <polygon
            key={`${key}-a`}
            points={
              dir === "H"
                ? `${cx - 1.2},${cy - 1.5} ${cx + 1.5},${cy} ${cx - 1.2},${cy + 1.5}`
                : `${cx - 1.5},${cy - 1.2} ${cx + 1.5},${cy - 1.2} ${cx},${cy + 1.5}`
            }
            fill="currentColor"
          />,
        );
      }
    }
  }
  return (
    <svg {...props} fill="none">
      {Frame}
      {cells}
    </svg>
  );
}
