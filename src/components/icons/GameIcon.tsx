import type { GameKey } from "@/lib/game-config";
import povezaveAsset from "@/assets/icons/povezave.png.asset.json";
import casovnicaAsset from "@/assets/icons/casovnica.png.asset.json";
import vijugaAsset from "@/assets/icons/vijuga.png.asset.json";
import odmevAsset from "@/assets/icons/odmev.png.asset.json";
import planinkaAsset from "@/assets/icons/planinka.png.asset.json";
import preklopAsset from "@/assets/icons/preklop.png.asset.json";

interface Props {
  game: GameKey;
  size?: number;
  className?: string;
}

/** Posodobljeni logotipi iger (enotna družina, zaobljen kvadrat). */
const ICONS: Record<GameKey, string> = {
  povezave: povezaveAsset.url,
  casovnica: casovnicaAsset.url,
  vijuga: vijugaAsset.url,
  odmev: odmevAsset.url,
  planinka: planinkaAsset.url,
  flux: preklopAsset.url,
};

export function GameIcon({ game, size = 44, className }: Props) {
  return (
    <img
      src={ICONS[game]}
      width={size}
      height={size}
      alt=""
      aria-hidden
      loading="lazy"
      decoding="async"
      className={className}
      style={{ width: size, height: size, display: "block", objectFit: "contain" }}
    />
  );
}
