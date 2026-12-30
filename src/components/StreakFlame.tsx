/** Plamen niza (prototip v4): oranžna kaplja z rumenim jedrom in številom. */
export function StreakFlame({
  value,
  size = 140,
  className = "",
}: {
  value: number | string;
  size?: number;
  className?: string;
}) {
  const digits = String(value).length;
  const fs = digits >= 3 ? 26 : digits === 2 ? 32 : 38;
  return (
    <svg
      viewBox="0 0 140 160"
      width={size}
      height={(size * 160) / 140}
      className={className}
      role="img"
      aria-label={
        typeof value === "number"
          ? `${value} ${value % 100 === 1 ? "dan" : value % 100 === 2 ? "dneva" : "dni"} zapored`
          : "Niz"
      }
    >
      <path
        d="M70 4 C96 34 132 64 132 100 a62 58 0 0 1 -124 0 C8 64 44 34 70 4 Z"
        fill="var(--flame)"
      />
      <path
        d="M70 68 C84 86 102 100 102 120 a32 32 0 0 1 -64 0 C38 100 56 86 70 68 Z"
        fill="var(--flame-core)"
      />
      <text
        x="70"
        y={124 + fs * 0.34}
        textAnchor="middle"
        fontFamily="'Source Serif 4', Georgia, serif"
        fontWeight={900}
        fontSize={fs}
        fill="var(--flame-ink)"
      >
        {value}
      </text>
    </svg>
  );
}
