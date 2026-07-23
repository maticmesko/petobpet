import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";

type State =
  | { kind: "todo" }
  | { kind: "inProgress" }
  | { kind: "done"; totalMs: number };

export function GameCard({ game, state, playersToday }: { game: GameMeta; state: State; playersToday?: number }) {
  const color = game.color;
  const done = state.kind === "done";
  return (
    <Link
      to="/igra/$game"
      params={{ game: game.key }}
      className={`flex items-center gap-3 rounded-2xl bg-card border border-border px-3 py-3 active:scale-[0.99] transition-transform ${done ? "opacity-70" : ""}`}
    >
      <div
        className="size-11 shrink-0 rounded-xl grid place-items-center text-lg"
        style={{ backgroundColor: `var(--${color}-soft)`, color: `var(--${color})` }}
      >
        <span aria-hidden>{game.emoji}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-bold truncate">{game.name}</h3>
          {done && (
            <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">✓ rešeno</span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground truncate">
          {done && state.kind === "done"
            ? `Tvoj čas: ${formatDuration(state.totalMs)}`
            : `${playersToday ?? 0} rešilo${state.kind === "inProgress" ? " · v teku" : ""}`}
        </p>
      </div>
      <div
        className="rounded-full px-4 py-2 text-xs font-bold"
        style={
          done
            ? { color: `var(--${color})`, border: `1px solid var(--${color})` }
            : { backgroundColor: `var(--${color})`, color: "white" }
        }
      >
        {done ? "Poglej" : state.kind === "inProgress" ? "Nadaljuj" : "Reši"}
      </div>
    </Link>
  );
}
