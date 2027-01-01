import type { ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { GameLoading } from "@/components/GameLoading";

/**
 * Statična ovojnica igralne strani — vidna že ob prvem (strežniškem) renderju.
 * Videti je kot uvodni zaslon, zato ob nalaganju ni skoka postavitve.
 */
export function GameShellStatic({
  game,
  state = "loading",
}: {
  game: GameMeta;
  state?: "loading" | "unavailable" | "disabled";
  children?: ReactNode;
}) {
  return (
    <GameLoading
      name={game.name}
      shortHow={game.shortHow}
      color={game.color}
      icon={<GameIcon game={game.key} size={96} />}
      state={state === "loading" ? "loading" : "message"}
      message={
        state === "disabled"
          ? "Uredništvo je uganko začasno umaknilo. Poskusi z drugo."
          : "Današnja uganka še ni na voljo. Nova izide vsak dan ob 5.00."
      }
    />
  );
}
