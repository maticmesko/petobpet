import kraljiceAsset from "@/assets/icons/kraljice.svg.asset.json";

/** One original prototype asset for the homepage, welcome, rules and header. */
export function KraljiceIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={kraljiceAsset.url}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`block shrink-0 object-contain dark:[filter:invert(1)_hue-rotate(180deg)] ${className}`}
    />
  );
}
