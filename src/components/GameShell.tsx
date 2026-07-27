import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";
import { formatPuzzleNumber } from "@/lib/puzzle-number";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  const [revealOpen, setRevealOpen] = useState(false);
  const [hintPulse, setHintPulse] = useState(false);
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
    setHintPulse(true);
    setTimeout(() => setHintPulse(false), 700);
  }
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md md:max-w-2xl lg:max-w-3xl px-5 md:px-8 pt-4">
        {/* Utility bar */}
        <div className="flex items-baseline justify-between gap-3 eyebrow">
          <div className="flex items-baseline gap-3">
            <Link to="/" className="text-muted-foreground hover:text-foreground">
              ← Domov
            </Link>
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("top5:explainer-reopen", { detail: { game: game.key } }),
                )
              }
              aria-label="Kako se igra"
              title="Kako se igra"
              className="text-muted-foreground hover:text-foreground"
            >
              ?
            </button>
          </div>
          <div className="flex items-baseline gap-3">
            {!hideTimer && <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />}
            <button
              onClick={triggerHint}
              disabled={!onHint || cooling}
              className={`eyebrow text-muted-foreground hover:text-foreground transition-opacity ${hintPulse ? "underline underline-offset-4 decoration-foreground" : ""} disabled:opacity-40 disabled:cursor-not-allowed`}
              title={!onHint ? "Ta igra nima namigov" : cooling ? `Počakaj ${remaining}s` : "Namig"}
            >
              {cooling ? `Namig ${remaining}s` : "Namig"}
            </button>
            <button
              onClick={() => onGiveUp && setRevealOpen(true)}
              disabled={!onGiveUp}
              className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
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
            <PuzzleNumberBadge />
          </div>
          {puzzleTitle && (
            <h1 className="mt-2 game-title animate-fade-in">
              {puzzleTitle}
            </h1>
          )}
          {(DAILY_GAME_KEYS as readonly string[]).includes(game.key) && (
            <div className="mt-3">
              <BrandBars variant="single" active={game.key} size="sm" />
            </div>
          )}
        </header>

        <div className="mt-6 space-y-6 pb-6">{children}</div>
        {hintsUsed > 0 && (
          <div className="mt-2 mb-4 text-center eyebrow text-muted-foreground">
            {hintsUsed} {hintsUsed === 1 ? "namig" : "namigov"} porabljenih
          </div>
        )}
      </div>

      <AlertDialog open={revealOpen} onOpenChange={setRevealOpen}>
        <AlertDialogContent className="sm:rounded-none rounded-none border-2 border-foreground shadow-none max-w-sm p-6 gap-3">
          <AlertDialogHeader className="space-y-2">
            <div className="eyebrow" style={{ color }}>Razkrij rešitev</div>
            <AlertDialogTitle className="font-serif text-3xl font-black tracking-tight leading-tight">
              Si prepričan?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-snug text-muted-foreground">
              S tem bo igra označena kot predana. Rezultat ne bo enak kot pri samostojni rešitvi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="!flex-row !justify-between items-baseline !space-x-0 border-t border-border pt-4 mt-2">
            <AlertDialogCancel className="eyebrow text-muted-foreground hover:text-foreground bg-transparent border-0 shadow-none h-auto px-0 py-0 mt-0 rounded-none hover:bg-transparent">
              Prekliči
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { setRevealOpen(false); onGiveUp?.(); }}
              className="eyebrow border-b border-foreground rounded-none bg-transparent text-foreground hover:bg-transparent hover:text-foreground shadow-none h-auto px-0 py-0"
            >
              Razkrij →
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function PuzzleNumberBadge() {
  const n = useCurrentPuzzleNumber();
  if (!n) return null;
  return <span className="text-muted-foreground tabular-nums">· {formatPuzzleNumber(n)}</span>;
}
