import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { pluralizePoints } from "@/lib/scoring";
import { useCardImpression } from "@/lib/analytics/hooks";
import { track } from "@/lib/analytics/client";
import { countsTowardDailyGoal } from "@/lib/analytics/catalog";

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
  const subline =
    state.kind === "done"
      ? `✓ ${pluralizePoints(state.score)}`
      : state.kind === "revealed"
        ? "Razkrito · 0 točk"
        : state.kind === "inProgress"
          ? "V teku"
          : game.shortHow;

  return (
    <Link
      ref={impressionRef as React.Ref<HTMLAnchorElement>}
      onClick={() =>
        track(
          "game_selected",
          { position, card_state: state.kind, card_is_daily: isDaily },
          { gameKey: game.key },
        )
      }
      to="/igra/$game"
      params={{ game: game.key }}
      className="group grid grid-cols-[3px_auto_1fr_auto] items-center gap-4 py-[18px] md:py-4 active:opacity-70 transition-opacity"
    >

      <span
        aria-hidden
        className="self-center h-14 md:h-14 rounded-sm"
        style={{ backgroundColor: `var(--${game.color})` }}
      />
      <GameIcon game={game.key} size={40} className="text-foreground shrink-0 md:hidden" />
      <GameIcon game={game.key} size={48} className="text-foreground shrink-0 hidden md:block" />

      <div className="min-w-0">
        <h3 className="font-serif text-xl md:text-2xl lg:text-3xl font-bold tracking-tight leading-tight truncate">
          {game.name}
        </h3>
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
