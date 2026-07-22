import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";

export function GameShell({
  game,
  startedAt,
  penaltyMs,
  hintsUsed,
  maxHints = 2,
  onHint,
  onGiveUp,
  hideTimer,
  children,
  instructions,
}: {
  game: GameMeta;
  startedAt: number;
  penaltyMs: number;
  hintsUsed: number;
  maxHints?: number;
  onHint?: () => void;
  onGiveUp?: () => void;
  hideTimer?: boolean;
  children: ReactNode;
  instructions?: ReactNode;
}) {
  const color = `var(--${game.color})`;
  const soft = `var(--${game.color}-soft)`;
  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-4 pt-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent"
          >
            ← Domov
          </Link>
          <div className="flex items-center gap-2">
            {onHint && (
              <button
                onClick={onHint}
                disabled={hintsUsed >= maxHints}
                className="rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                style={{ backgroundColor: soft, color }}
              >
                💡 Namig {hintsUsed}/{maxHints}
              </button>
            )}
            {onGiveUp && (
              <button
                onClick={onGiveUp}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent"
              >
                Razkrij rešitev
              </button>
            )}
          </div>
        </div>

        <header className="mt-4 flex items-start justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest" style={{ color }}>
              {game.emoji} {game.name}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{game.tagline}</p>
          </div>
          {!hideTimer && <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />}
        </header>

        {instructions && (
          <div className="mt-3 rounded-xl p-3 text-xs text-muted-foreground" style={{ backgroundColor: soft }}>
            {instructions}
          </div>
        )}

        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
