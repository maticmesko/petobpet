import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { GameSkeleton } from "@/components/GameSkeleton";

/**
 * Statična ovojnica igralne strani — vidna že ob prvem (strežniškem) renderju.
 * Pokaže ime igre, kratek opis in skeleton igralne površine, dokler se
 * dnevna uganka ne naloži (ali če ni na voljo).
 */
export function GameShellStatic({
  game,
  state = "loading",
  children,
}: {
  game: GameMeta;
  state?: "loading" | "unavailable" | "disabled";
  children?: ReactNode;
}) {
  const color = `var(--${game.color})`;
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pt-4">
        <div className="flex items-baseline justify-between gap-3 eyebrow">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            ← Domov
          </Link>
          <span className="text-muted-foreground">
            {state === "loading" ? "Nalagam…" : "Ni na voljo"}
          </span>
        </div>

        <header className="mt-5 border-t border-b border-foreground py-4">
          <div className="flex items-center gap-2 eyebrow" style={{ color }}>
            <GameIcon game={game.key} size={20} className="text-foreground" />
            <h1
              className={
                game.key !== "odmev"
                  ? "game-header-name"
                  : "m-0 p-0 text-[length:inherit] font-[inherit] leading-[inherit] tracking-[inherit]"
              }
            >
              {game.name}
            </h1>
          </div>
          <p
            className={
              game.key !== "odmev"
                ? "mt-2 game-instruction"
                : "mt-2 font-serif text-lg leading-snug"
            }
          >
            {game.shortHow}
          </p>
          {(DAILY_GAME_KEYS as readonly string[]).includes(game.key) && (
            <div className="mt-3">
              <BrandBars variant="single" active={game.key} size="sm" />
            </div>
          )}
        </header>

        <div className="mt-6 pb-10">
          {state === "unavailable" || state === "disabled" ? (
            <div className="border border-foreground px-4 py-6 text-center">
              <p className="font-serif text-lg">
                {state === "disabled"
                  ? "Ta uganka je trenutno onemogočena."
                  : "Današnja uganka še ni na voljo."}
              </p>
              <p className="mt-1 eyebrow normal-case text-muted-foreground">
                {state === "disabled"
                  ? "Uredništvo jo je začasno umaknilo. Poskusi z drugo uganko."
                  : "Nov komplet izide vsak dan ob 5.00 zjutraj."}
              </p>
              <Link to="/" className="mt-4 inline-block eyebrow border-b border-foreground">
                Nazaj domov →
              </Link>
            </div>
          ) : (
            (children ?? <GameSkeleton game={game.key} />)
          )}
        </div>
      </div>
    </main>
  );
}
