import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";

type State =
  | { kind: "todo" }
  | { kind: "inProgress" }
  | { kind: "done"; totalMs: number };

export function GameCard({ game, state, playersToday, index, hideMeta }: { game: GameMeta; state: State; playersToday?: number; index?: number; hideMeta?: boolean }) {
  const done = state.kind === "done";
  const inProg = state.kind === "inProgress";
  return (
    <Link
      to="/igra/$game"
      params={{ game: game.key }}
      className="group flex items-center gap-4 py-4 active:opacity-70 transition-opacity"
    >
      <div
        className="w-1 self-stretch shrink-0"
        style={{ backgroundColor: `var(--${game.color})` }}
        aria-hidden
      />
      <div className="flex-1 min-w-0">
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
        <h3 className="font-serif text-2xl font-bold tracking-tight leading-tight mt-0.5">
          {game.name}
        </h3>
        <p className="mt-1 text-[13px] text-muted-foreground leading-snug">
          {done && state.kind === "done"
            ? `Tvoj čas: ${formatDuration(state.totalMs)}`
            : hideMeta
            ? game.tagline
            : `${playersToday ?? 0} rešitev danes`}
        </p>
      </div>
      <div className="shrink-0 self-center">
        <span className="eyebrow border-b border-foreground pb-0.5 group-hover:opacity-60">
          {done ? "Poglej →" : inProg ? "Nadaljuj →" : "Reši →"}
        </span>
      </div>
    </Link>
  );
}
