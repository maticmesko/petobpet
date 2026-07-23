import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";

const HINT_COOLDOWN_MS = 10_000;

export function GameShell({
  game,
  startedAt,
  penaltyMs,
  hintsUsed,
  onHint,
  onGiveUp,
  hideTimer,
  puzzleTitle,
  children,
}: {
  game: GameMeta;
  startedAt: number;
  penaltyMs: number;
  hintsUsed: number;
  onHint?: () => void;
  onGiveUp?: () => void;
  hideTimer?: boolean;
  puzzleTitle?: string;
  children: ReactNode;
}) {
  const color = `var(--${game.color})`;
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (cooldownUntil <= now) return;
    tick.current = setInterval(() => setNow(Date.now()), 250);
    return () => { if (tick.current) clearInterval(tick.current); };
  }, [cooldownUntil, now]);
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const cooling = remaining > 0;
  function triggerHint() {
    if (cooling) return;
    onHint?.();
    setCooldownUntil(Date.now() + HINT_COOLDOWN_MS);
    setNow(Date.now());
  }
  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-4 pt-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="rounded-full px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            ← Domov
          </Link>
          <div className="flex items-center gap-2">
            {!hideTimer && <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />}
            {onHint && (
              <button
                onClick={triggerHint}
                disabled={cooling}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                style={{ color }}
                title={cooling ? `Počakaj ${remaining}s` : "Namig"}
              >
                💡 {cooling ? `${remaining}s` : "Namig"}
              </button>
            )}
            {onGiveUp && (
              <button
                onClick={onGiveUp}
                className="rounded-full px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                title="Razkrij rešitev"
              >
                Razkrij
              </button>
            )}
          </div>
        </div>

        <header className="mt-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color }}>
            <span className="mr-1">{game.emoji}</span>{game.name}
          </div>
          {puzzleTitle && (
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight leading-tight animate-fade-in">
              {puzzleTitle}
            </h1>
          )}
        </header>

        <div className="mt-5">{children}</div>
        {hintsUsed > 0 && (
          <div className="mt-2 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            {hintsUsed} {hintsUsed === 1 ? "namig" : "namigov"} porabljenih
          </div>
        )}
      </div>
    </main>
  );
}
