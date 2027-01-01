/** Shared Sudoku mark (prototype glyph): 2×2 grid with a filled sudoku-green cell. */
export function SudokuIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="1.75 1.75 40.5 40.5"
      aria-hidden
      className={`t5-icon block shrink-0 ${className}`}
    >
      <rect
        x="3"
        y="3"
        width="38"
        height="38"
        rx="7"
        fill="var(--card)"
        stroke="var(--foreground)"
        strokeWidth="2.5"
      />
      <path d="M22 3v38M3 22h38" stroke="var(--foreground)" strokeWidth="2" />
      <path d="M22 22h19v12a7 7 0 0 1-7 7H22z" fill="var(--sudoku)" />
      <text
        x="12.5"
        y="17.5"
        textAnchor="middle"
        fontFamily="'Source Serif 4',Georgia,serif"
        fontWeight="900"
        fontSize="13"
        fill="var(--foreground)"
      >
        3
      </text>
      <text
        x="31.5"
        y="17.5"
        textAnchor="middle"
        fontFamily="'Source Serif 4',Georgia,serif"
        fontWeight="900"
        fontSize="13"
        fill="var(--sudoku)"
      >
        6
      </text>
      <text
        x="12.5"
        y="36.5"
        textAnchor="middle"
        fontFamily="'Source Serif 4',Georgia,serif"
        fontWeight="900"
        fontSize="13"
        fill="var(--foreground)"
      >
        1
      </text>
      <text
        x="31.5"
        y="36.5"
        textAnchor="middle"
        fontFamily="'Source Serif 4',Georgia,serif"
        fontWeight="900"
        fontSize="13"
        fill="var(--card)"
      >
        9
      </text>
    </svg>
  );
}
