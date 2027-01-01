import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { useAccess } from "@/lib/billing/use-access";
import type { OfferContext } from "@/lib/billing/offers";
import { isDailyGame, getGame } from "@/lib/game-config";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { EXTRA_GAMES, isExtraKey } from "@/lib/extra/games";
import { getPuzzleDate } from "@/lib/time";
import { readAdventPlay } from "@/lib/advent";
import { GameLoading } from "@/components/GameLoading";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { GameIcon } from "@/components/icons/GameIcon";

const nameOf = (k: string) =>
  isExtraKey(k)
    ? EXTRA_GAMES[k].name
    : isCrosswordVariant(k)
      ? CROSSWORDS[k].name
      : (getGame(k)?.name ?? k);

/** Prikaže igro, če je na voljo, sicer vabilo k naročnini. Dokler je naročnina izklopljena, vedno prikaže igro. */
export function AccessGate({
  game,
  date,
  children,
}: {
  game: string;
  date: string;
  children: ReactNode;
}) {
  const access = useAccess();
  const [advent] = useState(() => !!readAdventPlay(game));
  const [open, setOpen] = useState(true);
  const navigate = useNavigate();
  // Varovalka: če stanje naročnine ne pride v 4 s, odločimo s tem, kar vemo.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 4000);
    return () => clearTimeout(t);
  }, []);
  // Današnjih pet ni nikoli zaklenjenih; drugje počakaj na stanje, da se ne pokaže »Igraj« in nato zaklep.
  const alwaysFree = isDailyGame(game) && date >= getPuzzleDate();
  if (!advent && !alwaysFree && !access.ready && !waited) {
    const tint = isCrosswordVariant(game) ? CROSSWORDS[game].color : game;
    const shortHow = isExtraKey(game)
      ? (EXTRA_GAMES[game].shortHow ?? EXTRA_GAMES[game].meta)
      : isCrosswordVariant(game)
        ? CROSSWORDS[game].shortHow
        : (getGame(game)?.shortHow ?? "");
    const icon = isExtraKey(game) ? (
      <ExtraIcon game={game} size={96} />
    ) : isCrosswordVariant(game) ? (
      <CrosswordIcon variant={game} size={96} />
    ) : getGame(game) ? (
      <GameIcon game={getGame(game)!.key} size={96} />
    ) : null;
    return <GameLoading name={nameOf(game)} shortHow={shortHow} color={tint} icon={icon} />;
  }
  if (advent || !access.locked({ kind: "game", key: game, date })) return <>{children}</>;
  const past = date < getPuzzleDate();
  const context: OfferContext =
    past && (isDailyGame(game) || access.cfg.games[game] !== "sub")
      ? { ctx: "archive" }
      : { ctx: "game", key: game, name: nameOf(game) };
  const color = isCrosswordVariant(game) ? CROSSWORDS[game].color : game;
  return (
    <main
      className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center"
      style={{ backgroundColor: `var(--${color}-soft)` }}
    >
      <h1 className="text-balance font-serif text-[34px] font-black leading-[1.05]">
        {context.ctx === "archive" ? "Arhiv je za naročnike." : `${nameOf(game)} je za naročnike.`}
      </h1>
      <p className="max-w-[300px] font-serif text-lg leading-snug">
        Pet ugank dneva ostane brezplačnih.
      </p>
      <div className="flex w-full max-w-[300px] flex-col gap-2.5">
        <Button size="xl" onClick={() => setOpen(true)}>
          Poglej ponudbo
        </Button>
        <Button asChild size="xl" variant="outline">
          <Link to="/">Na današnje uganke</Link>
        </Button>
      </div>
      {open && (
        <OfferSheet
          access={access}
          context={context}
          onClose={() => navigate({ to: "/" })}
          onSuccess={() => setOpen(false)}
        />
      )}
    </main>
  );
}
