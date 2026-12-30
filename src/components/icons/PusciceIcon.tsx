import pusciceAsset from "@/assets/icons/puscice.svg.asset.json";

/** One original prototype asset for the homepage, welcome, rules and header. */
export function PusciceIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={pusciceAsset.url}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`block shrink-0 object-contain dark:[filter:invert(1)_hue-rotate(180deg)] ${className}`}
    />
  );
}
