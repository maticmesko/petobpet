import cvetober from "@/assets/icons/cvetober.png.asset.json";
import kraljice from "@/assets/icons/kraljice.svg.asset.json";
import lestvica from "@/assets/icons/lestvica.png.asset.json";
import mozaik from "@/assets/icons/mozaik.png.asset.json";
import nit from "@/assets/icons/nit.svg?url";
import puscice from "@/assets/icons/puscice.svg.asset.json";
import sestavljanka from "@/assets/icons/sestavljanka.svg?url";
import stopnice from "@/assets/icons/stopnice.svg?url";
import { SudokuIcon } from "@/components/icons/SudokuIcon";
import type { ExtraKey } from "@/lib/extra/games";

export const EXTRA_ICON_URL: Record<Exclude<ExtraKey, "sudoku">, string> = {
  nit,
  stopnice,
  sestavljanka,
  cvetober: cvetober.url,
  lestvica: lestvica.url,
  mozaik: mozaik.url,
  kraljice: kraljice.url,
  puscice: puscice.url,
};

/** Enotna ikona dodatne igre za naslovnico, uvod, pravila, glavo, arhiv in statistiko. */
export function ExtraIcon({
  game,
  size = 44,
  className = "",
}: {
  game: ExtraKey;
  size?: number;
  className?: string;
}) {
  if (game === "sudoku") return <SudokuIcon size={size} />;
  return (
    <img
      src={EXTRA_ICON_URL[game]}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`block shrink-0 object-contain dark:[filter:invert(1)_hue-rotate(180deg)] ${className}`}
    />
  );
}
