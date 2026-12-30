import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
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
      className="group grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70 transition-opacity"
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >
      <span
        aria-hidden
        className="h-[52px] self-center rounded-[2px]"
        style={{ backgroundColor: `var(--${game.color})` }}
      />
      <span className="relative shrink-0">
        <GameIcon game={game.key} size={44} framed={false} className="text-foreground shrink-0" />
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

      <div className="min-w-0">
        <h3 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-serif text-[20px] font-black leading-[1.05]">
          <span className="truncate">{game.name}</span>
          {next && (
            <span className="shrink-0 rounded-[6px] bg-foreground px-2 py-1 font-sans text-[10px] font-bold uppercase leading-none text-primary-foreground tracking-[0.12em]">
              Naslednja
            </span>
          )}
        </h3>
        <p
          className={`mt-1 text-[13px] text-muted-foreground leading-[1.28] md:text-sm ${
            state.kind === "done" ? "tabular" : ""
          }`}
        >
          {subline}
        </p>
      </div>
      <span className="shrink-0 self-center text-sm font-bold tabular-nums text-foreground">
        {state.kind === "done" ? (
          `${state.score}`
        ) : state.kind === "revealed" ? (
          "0"
        ) : (
          <span aria-hidden className="text-[30px] font-bold leading-none text-muted-foreground">
            ›
          </span>
        )}
      </span>
    </Link>
  );
}
