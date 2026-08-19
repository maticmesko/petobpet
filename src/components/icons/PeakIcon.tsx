/**
 * Lastna stroke ikona gore — nadomešča sistemske emojije (🏔️/⛰) v Planinki.
 * Isti risarski jezik kot logo Planinke: čiste linije, currentColor, brez fill.
 */
export function PeakIcon({
  size = 20,
  variant = "rock",
  className,
  strokeWidth,
}: {
  size?: number;
  /** "rock" = zaprto polje na mreži, "summit" = osvojen vrh (z zastavico). */
  variant?: "rock" | "summit";
  className?: string;
  strokeWidth?: number;
}) {
  const sw = strokeWidth ?? Math.max(1.25, size * 0.09);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      className={className}
      aria-hidden
    >
      {/* Glavni vrh + stranski vrh */}
      <path d="M2.5 19h19" />
      <path d="M5 19 11 7.5 17 19" />
      <path d="M13.8 12.2 16.5 8l5 11" />
      {/* Snežna kapa glavnega vrha */}
      <path d="M9.1 11 11 12.4 12.9 11" />
      {variant === "summit" && (
        <>
          <path d="M11 7.5V3" />
          <path d="M11 3.4h4.2L13.6 5.2 15.2 7H11" />
        </>
      )}
    </svg>
  );
}
