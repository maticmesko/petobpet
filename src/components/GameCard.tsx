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
  next = false,
}: {
  game: GameMeta;
  state: State;
  playersToday?: number;
  index?: number;
  hideMeta?: boolean;
  next?: boolean;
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
      className="group grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70 transition-opacity"
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >

      <span
        aria-hidden
        className="h-[52px] self-center rounded-[2px]"
        style={{ backgroundColor: `var(--${game.color})` }}
      />
      <GameIcon
        game={game.key}
        size={44}
        className="text-foreground shrink-0"
      />

      <div className="min-w-0">
        <h3 className="flex min-w-0 items-center gap-2 font-serif text-xl font-bold leading-[1.15]">
          <span className="truncate">{game.name}</span>
          {next && <span className="shrink-0 rounded-[6px] bg-foreground px-1.5 py-[3px] font-sans text-[11px] font-bold uppercase leading-none text-primary-foreground tracking-[0.12em]">Naslednja</span>}
        </h3>
        <p
          className={`mt-0.5 text-[13px] text-muted-foreground leading-snug ${
            state.kind === "done" ? "tabular" : ""
          }`}
        >
          {subline}
        </p>
      </div>
      <span className="shrink-0 self-center text-sm font-bold tabular-nums text-foreground">
        {state.kind === "done" ? `${state.score} t.` : state.kind === "revealed" ? "0" : <span aria-hidden className="text-[26px] font-normal leading-none text-muted-foreground">›</span>}
      </span>
    </Link>
  );
}
