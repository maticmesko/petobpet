import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";

type State =
  | { kind: "todo" }
  | { kind: "inProgress" }
  | { kind: "done"; totalMs: number };

export function GameCard({ game, state, playersToday }: { game: GameMeta; state: State; playersToday?: number }) {
  const color = game.color;
  return (
    <Link
      to="/igra/$game"
      params={{ game: game.key }}
      className={`block bg-card rounded-2xl p-3 flex items-center gap-4 border border-border shadow-sm active:scale-[0.99] transition-transform ${state.kind === "done" ? "opacity-75" : ""}`}
    >
      <div
        className={`size-16 shrink-0 rounded-xl flex items-center justify-center text-2xl`}
        style={{ backgroundColor: `var(--${color}-soft)`, color: `var(--${color})` }}
      >
        <span aria-hidden>{game.emoji}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-extrabold truncate">{game.name}</h3>
          {state.kind === "done" && (
            <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Rešeno</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate">{game.tagline}</p>
        <div className="flex items-center gap-2 mt-1 text-[10px] font-semibold text-muted-foreground">
          {state.kind === "done" ? (
            <span className="tabular" style={{ color: `var(--${color})` }}>Tvoj čas: {formatDuration(state.totalMs)}</span>
          ) : (
            <>
              <span>{playersToday ?? 0} rešilo danes</span>
              {state.kind === "inProgress" && <span>· v teku</span>}
            </>
          )}
        </div>
      </div>
      {state.kind === "done" ? (
        <div
          className="rounded-full border-2 px-4 py-2 text-xs font-extrabold"
          style={{ borderColor: `var(--${color})`, color: `var(--${color})` }}
        >
          Poglej
        </div>
      ) : (
        <div
          className="rounded-full text-primary-foreground px-5 py-2.5 text-xs font-extrabold shadow-lg"
          style={{ backgroundColor: `var(--${color})`, color: "white", boxShadow: `0 8px 24px -8px var(--${color})` }}
        >
          {state.kind === "inProgress" ? "Nadaljuj" : "Reši"}
        </div>
      )}
    </Link>
  );
}
