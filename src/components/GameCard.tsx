import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";
import { GameIcon } from "@/components/icons/GameIcon";

type State =
  | { kind: "todo" }
  | { kind: "inProgress" }
  | { kind: "done"; totalMs: number };

export function GameCard({ game, state, playersToday, index, hideMeta }: { game: GameMeta; state: State; playersToday?: number; index?: number; hideMeta?: boolean }) {
  const done = state.kind === "done";
  const inProg = state.kind === "inProgress";
  const cta = done ? "REZULTAT →" : inProg ? "NADALJUJ →" : "IGRAJ →";
  return (
    <Link
      to="/igra/$game"
      params={{ game: game.key }}
      className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 md:gap-5 py-4 md:py-5 active:opacity-70 transition-opacity"
    >
      <GameIcon game={game.key} size={44} className="text-foreground shrink-0 md:hidden" />
      <GameIcon game={game.key} size={60} className="text-foreground shrink-0 hidden md:block lg:hidden" />
      <GameIcon game={game.key} size={72} className="text-foreground shrink-0 hidden lg:block" />
      <div className="min-w-0">
        {!hideMeta && (
          <div className="eyebrow text-muted-foreground">
            Igra №{index ?? 1}
            {done && <span className="ml-2 text-foreground">· Rešeno</span>}
            {inProg && <span className="ml-2 text-foreground">· V teku</span>}
          </div>
        )}
        {hideMeta && (done || inProg) && (
          <div className="eyebrow text-muted-foreground">
            {done ? "Rešeno" : "V teku"}
          </div>
        )}
        <h3 className="font-serif text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight leading-tight mt-0.5">
          {game.name}
        </h3>
        <p className="mt-1 text-[13px] md:text-sm lg:text-base text-muted-foreground leading-snug">
          {done && state.kind === "done"
            ? `Tvoj čas: ${formatDuration(state.totalMs)}`
            : hideMeta
            ? game.tagline
            : `${playersToday ?? 0} rešitev danes`}
        </p>
      </div>
      <span className="eyebrow md:text-sm border-b border-foreground pb-0.5 group-hover:opacity-60 self-center whitespace-nowrap">
        {cta}
      </span>
    </Link>
  );
}
