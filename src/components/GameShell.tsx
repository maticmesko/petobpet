import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";
import { GameIcon } from "@/components/icons/GameIcon";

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
    if (cooling || !onHint) return;
    onHint();
    setCooldownUntil(Date.now() + HINT_COOLDOWN_MS);
    setNow(Date.now());
  }
  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-5 pt-4">
        {/* Fixed header grid: [Home] · space · [Time] [Hint] [Reveal] */}
        <div className="flex items-center justify-between gap-3 eyebrow">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            ← Domov
          </Link>
          <div className="flex items-center gap-3">
            {!hideTimer && <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />}
            <button
              onClick={triggerHint}
              disabled={!onHint || cooling}
              className="eyebrow border-b border-foreground pb-0.5 disabled:opacity-30 disabled:border-transparent disabled:cursor-not-allowed"
              title={!onHint ? "Ta igra nima namigov" : cooling ? `Počakaj ${remaining}s` : "Namig"}
            >
              {cooling ? `Namig ${remaining}s` : "Namig"}
            </button>
            <button
              onClick={onGiveUp}
              disabled={!onGiveUp}
              className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
              title="Razkrij rešitev"
            >
              Razkrij
            </button>
          </div>
        </div>

        <header className="mt-5 border-t border-b border-foreground py-4">
          <div className="flex items-center gap-2 eyebrow" style={{ color }}>
            <GameIcon game={game.key} size={20} className="text-foreground" />
            <span>{game.name}</span>
          </div>
          {puzzleTitle && (
            <h1 className="mt-2 game-title animate-fade-in">
              {puzzleTitle}
            </h1>
          )}
        </header>

        <div className="mt-6 space-y-6">{children}</div>
        {hintsUsed > 0 && (
          <div className="mt-4 text-center eyebrow text-muted-foreground">
            {hintsUsed} {hintsUsed === 1 ? "namig" : "namigov"} porabljenih
          </div>
        )}
      </div>
    </main>
  );
}
