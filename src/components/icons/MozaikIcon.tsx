import mozaikAsset from "@/assets/icons/mozaik.png.asset.json";
import { FramedArt } from "@/components/icons/GameIcon";

/** Ikona Mozaika v skupnem okvirju. */
export function MozaikIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return <FramedArt src={mozaikAsset.url} size={size} className={className} />;
}
