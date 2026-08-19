import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";
import { formatPuzzleNumber } from "@/lib/puzzle-number";
import { useGameTracker } from "@/lib/analytics/game-context";
import { track } from "@/lib/analytics/client";
import { useSolutionView } from "@/lib/solution-view";

const HINT_COOLDOWN_MS = 10_000;
const IDLE_NUDGE_MS = 15_000;


export function GameShell({
  game,
  startedAt,
  penaltyMs,
  hintsUsed,
  mistakes,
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
  /** Trenutno število napak — samo za analitiko, ne prikaže se. */
  mistakes?: number;
  onHint?: () => void;
  onGiveUp?: () => void;
  hideTimer?: boolean;
  puzzleTitle?: string;
  children: ReactNode;
}) {
  const solutionView = useSolutionView();
  const color = `var(--${game.color})`;
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [hintPulse, setHintPulse] = useState(false);
  const [nudge, setNudge] = useState(false);
  const lastActivity = useRef(Date.now());
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const tracker = useGameTracker();

  // Če igralec 15 s ne stori ničesar, nežno predlagamo namig.
  useEffect(() => {
    if (!onHint || solutionView) return;
    const id = setInterval(() => {
      setNudge(Date.now() - lastActivity.current > IDLE_NUDGE_MS);
    }, 1000);
    return () => clearInterval(id);
  }, [onHint, solutionView]);

  function markActivity() {
    lastActivity.current = Date.now();
    setNudge(false);
  }


  // Sledenje namigom: sproži se ob dejanskem povečanju števca.
  const lastHints = useRef(hintsUsed);
  useEffect(() => {
    if (hintsUsed > lastHints.current) tracker?.trackHint(hintsUsed);
    lastHints.current = hintsUsed;
  }, [hintsUsed, tracker]);

  // Sledenje napakam: prav tako ob povečanju, brez vidne spremembe.
  const lastMistakes = useRef(mistakes ?? 0);
  useEffect(() => {
    const m = mistakes ?? 0;
    if (m > lastMistakes.current) tracker?.trackMistake({ mistake_index: m });
    lastMistakes.current = m;
  }, [mistakes, tracker]);

  useEffect(() => {
    if (cooldownUntil <= now) return;
    tick.current = setInterval(() => setNow(Date.now()), 250);
    return () => { if (tick.current) clearInterval(tick.current); };
  }, [cooldownUntil, now]);
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const cooling = remaining > 0;
  function triggerHint() {
    if (cooling || !onHint) return;
    markActivity();
    onHint();
    setCooldownUntil(Date.now() + HINT_COOLDOWN_MS);
    setNow(Date.now());
    setHintPulse(true);
    setTimeout(() => setHintPulse(false), 700);
  }

  const showNudge = nudge && !!onHint && !cooling && !solutionView;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pt-4">
        {/* Utility bar */}
        <div className="flex items-baseline justify-between gap-3 eyebrow">
          <div className="flex items-baseline gap-3">
            <Link to="/" className="text-muted-foreground hover:text-foreground">
              ← Domov
            </Link>
          </div>
          <div className="flex items-baseline gap-3">
            {!hideTimer && !solutionView && (
              <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />
            )}
            {solutionView && <span className="text-muted-foreground">Rešitev</span>}
            {!solutionView && (
            <button
              onClick={triggerHint}
              disabled={!onHint || cooling}
              className={`eyebrow transition-opacity ${showNudge ? "text-foreground border-b-2 border-foreground pulse" : "text-muted-foreground hover:text-foreground"} ${hintPulse ? "underline underline-offset-4 decoration-foreground" : ""} disabled:opacity-40 disabled:cursor-not-allowed`}
              title={!onHint ? "Ta igra nima namigov" : cooling ? `Počakaj ${remaining}s` : "Namig"}
            >
              {cooling ? `Namig ${remaining}s` : "Namig"}
            </button>
            )}

            <button
              onClick={() => {
                track("explainer_opened", { source: "game_shell" }, { gameKey: game.key });
                window.dispatchEvent(
                  new CustomEvent("top5:explainer-reopen", { detail: { game: game.key } }),
                );
              }}
              aria-label="Kako igrati"
              title="Kako igrati"
              className="eyebrow text-muted-foreground hover:text-foreground"
            >
              Kako igrati
            </button>
          </div>

        </div>

        <header className="mt-5 border-t border-b border-foreground py-4">
          <div className="flex items-center gap-2 eyebrow" style={{ color }}>
            <GameIcon game={game.key} size={20} className="text-foreground" />
            {puzzleTitle ? (
              <span>{game.name}</span>
            ) : (
              <h1 className="m-0 p-0 text-[length:inherit] font-[inherit] leading-[inherit] tracking-[inherit]">
                {game.name}
              </h1>
            )}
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

        {solutionView && (
          <div
            className="mt-3 border border-foreground px-3 py-2 eyebrow normal-case text-muted-foreground animate-fade-in"
            role="status"
          >
            Ogled rešitve — tvoj rezultat je zaklenjen in se ne spreminja.
          </div>
        )}

        {showNudge && (
          <div
            className="mt-3 flex items-center justify-between gap-3 border border-foreground px-3 py-2 animate-fade-in"
            role="status"
          >
            <span className="eyebrow normal-case text-muted-foreground">
              Se je zataknilo? Namig ti odkrije naslednji korak.
            </span>
            <button onClick={triggerHint} className="eyebrow border-b border-foreground shrink-0">
              Uporabi namig
            </button>
          </div>
        )}

        {/* Sledenje dejanjem znotraj igralne površine — brez vpliva na videz. */}
        <div
          className="mt-7 space-y-6 pb-2"
          onPointerDownCapture={() => {
            markActivity();
            tracker?.trackAction("interaction");
          }}
        >

          {children}
        </div>

        {hintsUsed > 0 && !solutionView && (
          <div className="mt-2 mb-4 text-center eyebrow text-muted-foreground">
            {hintsUsed} {hintsUsed === 1 ? "namig" : "namigov"} porabljenih
          </div>
        )}
      </div>

    </main>
  );
}

function PuzzleNumberBadge() {
  const n = useCurrentPuzzleNumber();
  if (!n) return null;
  return <span className="text-muted-foreground tabular-nums">· {formatPuzzleNumber(n)}</span>;
}
