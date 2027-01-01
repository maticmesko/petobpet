import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { Badge } from "@/components/brand/Badge";
import { GAME_ROW_CLASS, GameRowBody, GameRowEnd, GameRowSubline } from "@/components/GameRow";
import { pluralizePoints } from "@/lib/scoring";
import { useCardImpression } from "@/lib/analytics/hooks";
import { track } from "@/lib/analytics/client";
import { countsTowardDailyGoal } from "@/lib/analytics/catalog";
import { useXmasLive } from "@/components/ChristmasLayer";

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
  const xmas = useXmasLive().live && isDaily;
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
      className={GAME_ROW_CLASS}
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >
      <GameRowBody
        color={game.color}
        icon={
          <span className="relative shrink-0">
            <GameIcon game={game.key} size={44} className="shrink-0" />
            {xmas && (
              <span
                aria-hidden
                className="xm-bauble pointer-events-none absolute -top-[14px] right-[2px] flex flex-col items-center"
              >
                <span className="h-[9px] w-px bg-muted-foreground" />
                <span className="h-[3px] w-[5px] rounded-[1px] bg-muted-foreground" />
                <span
                  className="size-[11px] rounded-full"
                  style={{
                    backgroundColor: `var(--${game.color})`,
                    boxShadow: "inset -2px -2px 0 rgba(0,0,0,.2)",
                  }}
                />
              </span>
            )}
          </span>
        }
        title={game.name}
        badge={next ? <Badge>Naslednja</Badge> : undefined}
        subline={
          <GameRowSubline className={state.kind === "done" ? "tabular" : ""}>
            {subline}
          </GameRowSubline>
        }
        right={
          <GameRowEnd
            score={state.kind === "done" ? state.score : state.kind === "revealed" ? 0 : null}
          />
        }
      />
    </Link>
  );
}
