import mozaikAsset from "@/assets/icons/mozaik.png.asset.json";

/** Enotna ikona iz prototipa za naslovnico, uvod, pravila in glavo igre. */
export function MozaikIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={mozaikAsset.url}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`block shrink-0 object-contain dark:[filter:invert(1)_hue-rotate(180deg)] ${className}`}
    />
  );
}
