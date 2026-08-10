import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { pluralizePoints } from "@/lib/scoring";
import { useCardImpression } from "@/lib/analytics/hooks";
import { track } from "@/lib/analytics/client";
import { countsTowardDailyGoal } from "@/lib/analytics/catalog";
import { useIsMobile } from "@/hooks/use-mobile";

type State =
  | { kind: "todo" }
  | { kind: "inProgress" }
  | { kind: "revealed" }
  | { kind: "done"; score: number };

export function GameCard({
  game,
  state,
  index,
}: {
  game: GameMeta;
  state: State;
  playersToday?: number;
  index?: number;
  hideMeta?: boolean;
}) {
  const position = (index ?? 0) + 1;
  const isDaily = countsTowardDailyGoal(game.key);
  const impressionRef = useCardImpression(game.key, { position, isDaily });
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const statusLabel =
    state.kind === "done"
      ? `✓ ${pluralizePoints(state.score)}`
      : state.kind === "revealed"
        ? "Razkrito · 0 točk"
        : state.kind === "inProgress"
          ? "V teku"
          : null;
  const subline = statusLabel ?? game.shortHow;

  const bar = (
    <span
      aria-hidden
      className="self-center h-14 md:h-14 rounded-sm"
      style={{ backgroundColor: `var(--${game.color})` }}
    />
  );
  const icons = (
    <>
      <GameIcon game={game.key} size={40} className="text-foreground shrink-0 md:hidden" />
      <GameIcon game={game.key} size={48} className="text-foreground shrink-0 hidden md:block" />
    </>
  );
  const title = (
    <h3 className="font-serif text-xl md:text-2xl lg:text-3xl font-bold tracking-tight leading-tight truncate">
      {game.name}
    </h3>
  );

  function trackSelect() {
    track(
      "game_selected",
      { position, card_state: state.kind, card_is_daily: isDaily },
      { gameKey: game.key },
    );
  }

  // Mobilno: zložen prikaz — samo naslov, podrobnosti na dotik.
  if (isMobile) {
    return (
      <div ref={impressionRef as React.Ref<HTMLDivElement>}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full grid grid-cols-[3px_auto_1fr_auto] items-center gap-4 py-[18px] text-left active:opacity-70 transition-opacity"
        >
          {bar}
          {icons}
          <div className="min-w-0">
            {title}
            {statusLabel && (
              <p className="mt-0.5 text-[13px] text-muted-foreground leading-snug truncate tabular">
                {statusLabel}
              </p>
            )}
          </div>
          <span
            aria-hidden
            className={`self-center text-xl text-muted-foreground shrink-0 leading-none transition-transform ${
              open ? "rotate-90" : ""
            }`}
          >
            ›
          </span>
        </button>

        {open && (
          <div className="pl-[calc(3px+1rem+40px+1rem)] pb-4 animate-fade-in">
            <p className="text-[13px] text-muted-foreground leading-snug">{game.shortHow}</p>
            <Link
              to="/igra/$game"
              params={{ game: game.key }}
              onClick={trackSelect}
              className="mt-3 inline-block eyebrow border-b border-foreground"
            >
              {state.kind === "done" || state.kind === "revealed"
                ? "Poglej rezultat →"
                : state.kind === "inProgress"
                  ? "Nadaljuj →"
                  : "Igraj →"}
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      ref={impressionRef as React.Ref<HTMLAnchorElement>}
      onClick={trackSelect}
      to="/igra/$game"
      params={{ game: game.key }}
      className="group grid grid-cols-[3px_auto_1fr_auto] items-center gap-4 py-3 md:py-4 active:opacity-70 transition-opacity"
    >
      {bar}
      {icons}
      <div className="min-w-0">
        {title}
        <p
          className={`mt-0.5 text-[13px] md:text-sm text-muted-foreground leading-snug truncate ${
            state.kind === "done" ? "tabular" : ""
          }`}
        >
          {subline}
        </p>
      </div>
      <span
        aria-hidden
        className="self-center text-2xl text-muted-foreground shrink-0 leading-none"
      >
        ›
      </span>
    </Link>
  );
}
