import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { EXTRA_GAMES, type ExtraKey } from "@/lib/extra/games";
import { extraScore } from "@/lib/extra/results";

/** Točke današnje končane igre ali null. Sudoku upošteva boljšo od obeh velikosti. */
function readScore(game: ExtraKey, date: string): number | null {
  let best: number | null = null;
  for (const k of game === "sudoku"
    ? [`t5:sudoku6:${date}`, `t5:sudoku9:${date}`]
    : [`t5:${game}:${date}`]) {
    try {
      const s = JSON.parse(localStorage.getItem(k) ?? "null") as {
        start?: number;
        end?: number;
        hints?: number;
        h?: number;
        solved?: boolean;
        progress?: number;
      } | null;
      if (typeof s?.end !== "number" || typeof s.start !== "number") continue;
      best = Math.max(
        best ?? 0,
        extraScore({
          game,
          solved: s.solved !== false,
          durationMs: s.end - s.start,
          hintsUsed: s.hints ?? s.h ?? 0,
          progress: s.progress,
        }),
      );
    } catch {
      /* pokvarjen zapis preskočimo */
    }
  }
  return best;
}

/** Vrstica dodatne igre na naslovnici. */
export function ExtraGameCard({
  game: key,
  date,
  locked,
}: {
  game: ExtraKey;
  date: string;
  locked?: boolean;
}) {
  const game = EXTRA_GAMES[key];
  const [state, setState] = useState<{ seen: boolean; score: number | null }>({
    seen: true,
    score: null,
  });
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(`t5:seen:${key}`) === "1";
    } catch {
      /* ni obvezno */
    }
    setState({ seen, score: readScore(key, date) });
  }, [key, date]);
  return (
    <Link
      to={game.route as "/igra/sudoku"}
      onClick={() => {
        try {
          localStorage.setItem(`t5:seen:${key}`, "1");
        } catch {
          /* ni obvezno */
        }
      }}
      className="grid grid-cols-[3px_44px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[14px] py-4 pl-3.5 pr-4 active:opacity-70"
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >
      <span
        aria-hidden
        className="h-[52px] self-center rounded-[2px]"
        style={{ backgroundColor: `var(--${game.color})` }}
      />
      <ExtraIcon game={key} size={44} />
      <div className="min-w-0">
        <h3 className="truncate font-serif text-[20px] font-black leading-[1.05]">{game.name}</h3>
        <p className="mt-1 truncate text-[13px] leading-[1.28] text-muted-foreground md:text-sm">
          {game.meta}
        </p>
      </div>
      {state.score !== null ? (
        <span
          className="shrink-0 self-center text-sm font-bold tabular-nums"
          aria-label={`Odigrano, ${state.score} točk`}
        >
          {state.score}
        </span>
      ) : (
        <span className="flex flex-col items-center gap-1.5 self-center">
          {locked ? (
            <span role="img" aria-label="Za naročnike" className="flex w-4 flex-col items-center">
              <span className="h-[6px] w-[8px] rounded-t-[6px] border-2 border-b-0 border-muted-foreground" />
              <span className="h-[10px] w-[14px] rounded-[3px] bg-muted-foreground" />
            </span>
          ) : (
            !state.seen && (
              <span
                className="rounded-full px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.12em]"
                style={{ backgroundColor: "var(--novo)", color: "var(--novo-foreground)" }}
              >
                Novo
              </span>
            )
          )}
          {!locked && (
            <span aria-hidden className="text-[30px] font-bold leading-none text-muted-foreground">
              ›
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
