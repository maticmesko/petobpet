import type { GameKey } from "@/lib/game-config";
import povezaveArt from "@/assets/icons/povezave-art.png";
import casovnicaArt from "@/assets/icons/casovnica-art.png";
import vijugaArt from "@/assets/icons/vijuga-art.png";
import odmevArt from "@/assets/icons/odmev-art.png";
import planinkaArt from "@/assets/icons/planinka-art.png";
import preklopArt from "@/assets/icons/preklop-art.png";

interface Props {
  game: GameKey;
  size?: number;
  className?: string;
  framed?: boolean;
}

/** Risbe iger brez okvirja — okvir riše ta komponenta, da je obroba povsod enaka. */
const ART: Record<GameKey, string> = {
  povezave: povezaveArt,
  casovnica: casovnicaArt,
  vijuga: vijugaArt,
  odmev: odmevArt,
  planinka: planinkaArt,
  flux: preklopArt,
};

/** Enotna geometrija okvirja za vse ikone (igre + križanke). */
export const ICON_FRAME = {
  border: (size: number) => Math.max(1.5, Math.round(size * 0.055 * 2) / 2),
  radius: (size: number) => Math.round(size * 0.23),
  padding: (size: number) => Math.round(size * 0.09),
};

export function GameIcon({ game, size = 44, className, framed = true }: Props) {
  const border = ICON_FRAME.border(size);
  const pad = ICON_FRAME.padding(size);
  return (
    <span
      aria-hidden
      className={`block shrink-0 ${framed ? "bg-card" : "bg-transparent"} ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        border: framed ? `${border}px solid currentColor` : undefined,
        borderRadius: framed ? ICON_FRAME.radius(size) : undefined,
        padding: framed ? pad : 0,
        boxSizing: "border-box",
      }}
    >
      <img
        src={ART[game]}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        className="dark:[filter:invert(1)_hue-rotate(180deg)]"
        style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }}
      />
    </span>
  );
}
