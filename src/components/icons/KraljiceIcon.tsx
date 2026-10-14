/** The same text-presentation queen used on the homepage and game screens. */
export function KraljiceIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return <span aria-hidden className={`grid shrink-0 place-items-center font-serif leading-none text-kraljice ${className}`} style={{ width: size, height: size, fontSize: size * 34 / 44 }}>{"\u265B\uFE0E"}</span>;
}