import pusciceAsset from "@/assets/icons/puscice.svg.asset.json";
import { PreframedArt } from "@/components/icons/GameIcon";

/** Ikona Puščic, poravnana z okvirjem ostalih ikon. */
export function PusciceIcon({ size = 44, className = "" }: { size?: number; className?: string }) {
  return <PreframedArt src={pusciceAsset.url} size={size} className={className} />;
}
