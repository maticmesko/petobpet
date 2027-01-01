import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { Badge } from "@/components/brand/Badge";
import { GAME_ROW_CLASS, GameRowBody, GameRowEnd, GameRowSubline } from "@/components/GameRow";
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
      className={GAME_ROW_CLASS}
      style={{ backgroundColor: `var(--${game.color}-soft)` }}
    >
      <GameRowBody
        color={game.color}
        icon={<ExtraIcon game={key} size={44} />}
        title={game.name}
        badge={!locked && state.score === null && !state.seen ? <Badge>Novo</Badge> : undefined}
        subline={<GameRowSubline>{game.meta}</GameRowSubline>}
        right={<GameRowEnd score={state.score} locked={locked} />}
      />
    </Link>
  );
}
