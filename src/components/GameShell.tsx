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
      <div className="mx-auto max-w-md px-5 pt-4">
        <div className="flex items-center justify-between eyebrow">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            ← Domov
          </Link>
          <div className="flex items-center gap-3">
            {!hideTimer && <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />}
            {onHint && (
              <button
                onClick={triggerHint}
                disabled={cooling}
                className="eyebrow border-b border-foreground pb-0.5 disabled:opacity-40 disabled:border-muted-foreground"
                title={cooling ? `Počakaj ${remaining}s` : "Namig"}
              >
                {cooling ? `Namig ${remaining}s` : "Namig"}
              </button>
            )}
            {onGiveUp && (
              <button
                onClick={onGiveUp}
                className="eyebrow text-muted-foreground hover:text-foreground"
                title="Razkrij rešitev"
              >
                Razkrij
              </button>
            )}
          </div>
        </div>

        <header className="mt-5 border-t border-b border-foreground py-4">
          <div className="eyebrow" style={{ color }}>
            <span className="mr-1">{game.emoji}</span>{game.name}
          </div>
          {puzzleTitle && (
            <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight leading-[1.05] animate-fade-in">
              {puzzleTitle}
            </h1>
          )}
        </header>

        <div className="mt-6">{children}</div>
        {hintsUsed > 0 && (
          <div className="mt-3 text-center eyebrow text-muted-foreground">
            {hintsUsed} {hintsUsed === 1 ? "namig" : "namigov"} porabljenih
          </div>
        )}
      </div>
    </main>
  );
}
