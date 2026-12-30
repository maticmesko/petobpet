import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { EXTRA_GAMES, isExtraKey } from "@/lib/extra/games";
import { getGame } from "@/lib/game-config";
// Ime, barva in pot katerekoli igre (dnevne, dodatne, križanke).
export const gameName = (k: string) =>
  isExtraKey(k)
    ? EXTRA_GAMES[k].name
    : isCrosswordVariant(k)
      ? CROSSWORDS[k].name
      : (getGame(k)?.name ?? k);
export const gameColor = (k: string) => `var(--${isCrosswordVariant(k) ? CROSSWORDS[k].color : k})`;
export const gameHref = (k: string) =>
  isExtraKey(k)
    ? EXTRA_GAMES[k].route
    : isCrosswordVariant(k)
      ? `/igra/krizanka/${k}`
      : `/igra/${k}`;
