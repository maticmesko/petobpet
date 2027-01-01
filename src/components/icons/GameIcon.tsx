import type { ReactNode } from "react";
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
  /** Ostane zaradi združljivosti; ikone so zdaj povsod v okvirju. */
  framed?: boolean;
}

/** Risbe iger brez okvirja — okvir riše IconFrame, da je obroba povsod enaka. */
export const GAME_ART: Record<GameKey, string> = {
  povezave: povezaveArt,
  casovnica: casovnicaArt,
  vijuga: vijugaArt,
  odmev: odmevArt,
  planinka: planinkaArt,
  flux: preklopArt,
};

/** Enotna geometrija okvirja za vse ikone (igre, dodatne igre in križanke). */
export const ICON_FRAME = {
  border: (size: number) => Math.max(1.5, Math.round(size * 0.055 * 2) / 2),
  radius: (size: number) => Math.round(size * 0.23),
  padding: (size: number) => Math.round(size * 0.09),
};

/** Okvir ikone: bel papir, črna obroba, enaki radiji. V temnem načinu se ne obrne. */
export function IconFrame({
  size,
  className = "",
  children,
}: {
  size: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={`t5-icon block shrink-0 bg-card ${className}`}
      style={{
        width: size,
        height: size,
        border: `${ICON_FRAME.border(size)}px solid currentColor`,
        borderRadius: ICON_FRAME.radius(size),
        padding: ICON_FRAME.padding(size),
        boxSizing: "border-box",
      }}
    >
      {children}
    </span>
  );
}

/** Slika brez okvirja v skupnem okvirju. */
export function FramedArt({
  src,
  size,
  className,
}: {
  src: string;
  size: number;
  className?: string;
}) {
  return (
    <IconFrame size={size} className={className}>
      <img
        src={src}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }}
      />
    </IconFrame>
  );
}

/**
 * Slika, ki ima okvir že narisan (Kraljice, Puščice). Okvir v sliki zavzame
 * okoli 79 % platna, zato jo povečamo, da je zunanji rob enak kot pri IconFrame.
 */
export function PreframedArt({
  src,
  size,
  className = "",
}: {
  src: string;
  size: number;
  className?: string;
}) {
  const inner = Math.round(size * 1.265);
  return (
    <span
      aria-hidden
      className={`t5-icon relative grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt=""
        aria-hidden
        width={inner}
        height={inner}
        className="absolute object-contain"
        style={{ width: inner, height: inner, maxWidth: "none" }}
      />
    </span>
  );
}

export function GameIcon({ game, size = 44, className }: Props) {
  return <FramedArt src={GAME_ART[game]} size={size} className={className} />;
}
