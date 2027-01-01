import kraljiceAsset from "@/assets/icons/kraljice.svg.asset.json";
import { PreframedArt } from "@/components/icons/GameIcon";

/** Ikona Kraljic, poravnana z okvirjem ostalih ikon. */
export function KraljiceIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return <PreframedArt src={kraljiceAsset.url} size={size} className={className} />;
}
