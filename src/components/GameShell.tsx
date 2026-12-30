import { Link } from "@tanstack/react-router";
import { GameHeader } from "@/components/GameHeader";
import { usePuzzleTitle } from "@/lib/game-presentation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { ElapsedTimer } from "@/components/ElapsedTimer";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { useGameTracker } from "@/lib/analytics/game-context";
import { track } from "@/lib/analytics/client";
import { useSolutionView } from "@/lib/solution-view";
import { GameViewportContext, setGameViewport, type GameViewport } from "@/lib/game-viewport";
import { isShortViewport } from "@/lib/use-board-scale";
import { useGameFlow } from "@/lib/game-flow";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { Button } from "@/components/ui/button";
import { HINT_COOLDOWN_MS, ShellHintContext } from "@/components/HintButton";

const IDLE_NUDGE_MS = 15_000;

/** Dejanska notranja širina igralne površine (brez robov vsebnika). */
function measureWidth(scroll: HTMLElement, content: HTMLElement | null) {
  const el = content ?? scroll;
  const cs = typeof window !== "undefined" ? window.getComputedStyle(el) : null;
  const pad = cs ? parseFloat(cs.paddingLeft || "0") + parseFloat(cs.paddingRight || "0") : 40;
  return Math.max(0, el.clientWidth - pad);
}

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
  freeScroll,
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
  /** Uganka je rešena: vsebina se ne stiska več, dovoljeno je normalno drsenje. */
  freeScroll?: boolean;
  children: ReactNode;
}) {
  const solutionView = useSolutionView();
  const flow = useGameFlow();
  const archiveDate = flow.archiveDate ?? null;
  const title = usePuzzleTitle(game.key, flow.date, puzzleTitle);
  const unified = game.key !== "odmev";
  const [hintSince, setHintSince] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const lastActivity = useRef(Date.now());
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
    if (!hintSince) return;
    const t = setTimeout(() => setHintSince((s) => (s === hintSince ? 0 : s)), HINT_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [hintSince]);
  const cooling = hintSince > 0;
  function triggerHint() {
    if (cooling || !onHint) return;
    markActivity();
    onHint();
    setHintSince(Date.now());
  }
  const hintCtx = onHint && !solutionView ? { use: triggerHint, since: hintSince } : null;

  const showNudge = nudge && !!onHint && !cooling && !solutionView;

  // ===== Fiksna postavitev: merimo drsno območje in zgoščujemo glavo =====
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [footerEl, setFooterEl] = useState<HTMLDivElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [box, setBox] = useState({ height: 0, width: 0 });
  const [short, setShort] = useState(false);
  const [fitScale, setFitScale] = useState(1);

  // Merilo je odvisno SAMO od dejanske velikosti viewporta, ne od višine glave,
  // footerja ali obvestil. S tem preprečimo preklapljanje med dvema velikostma,
  // ko zgoščena glava spremeni razpoložljivo višino in sproži nov ResizeObserver.
  const fitRef = useRef<{ key: string; scale: number; collapsed: boolean; locked: boolean } | null>(
    null,
  );
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    if (freeScroll) {
      // Po rešeni uganki ne skaliramo — odgovori naj bodo berljivi in drsni.
      fitRef.current = null;
      setFitScale(1);
      setShort(isShortViewport());
      setBox({ height: el.clientHeight, width: measureWidth(el, content) });
      return;
    }
    const viewportKey = () => {
      const visual = window.visualViewport;
      const width = Math.round(visual?.width ?? window.innerWidth);
      const height = Math.round(visual?.height ?? window.innerHeight);
      return `${width}x${height}:${footerEl ? "footer" : "no-footer"}`;
    };
    const measure = () => {
      const key = viewportKey();
      const prev = fitRef.current;
      const isShort = isShortViewport();
      setShort(isShort);

      const nextBox = { height: el.clientHeight, width: measureWidth(el, content) };
      const topGap = content
        ? Math.max(0, content.getBoundingClientRect().top - el.getBoundingClientRect().top)
        : 0;
      const needed = content?.scrollHeight ?? el.scrollHeight;
      const available = Math.max(0, el.clientHeight - topGap - 18);
      const ratio = needed > 0 ? available / (needed + 12) : 1;
      const scale = needed > 0 ? Math.max(0.58, Math.min(1, ratio)) : 1;

      // Ko je merilo zaklenjeno, ga ne spreminjamo več — razen če vsebina
      // vseeno ne bi bila v celoti vidna (npr. naložene pisave, daljša mreža).
      if (prev?.key === key && prev.locked) {
        if (scale < prev.scale - 0.01) {
          setFitScale(scale);
          fitRef.current = { ...prev, scale };
        }
        return;
      }

      // Naslov ostane velik, dokler je na zaslonu dovolj prostora. Na položnih
      // zaslonih je glava vedno zgoščena — višina je tam dragocena.
      const firstForViewport = prev?.key !== key;
      const wantCollapsed = isShort || (firstForViewport ? ratio < 0.82 : prev.collapsed);

      setBox(nextBox);
      setCollapsed(wantCollapsed);
      setFitScale(scale);

      if (firstForViewport && wantCollapsed) {
        fitRef.current = { key, scale, collapsed: true, locked: false };
        window.requestAnimationFrame(measure);
        return;
      }

      fitRef.current = { key, scale, collapsed: wantCollapsed, locked: true };
    };

    const scheduleMeasure = () => window.requestAnimationFrame(measure);
    // Ob rotaciji zavržemo zaklenjeno merilo, da se plošča takoj prilagodi.
    const remeasureFresh = () => {
      fitRef.current = null;
      scheduleMeasure();
      [60, 200, 420].forEach((ms) => window.setTimeout(measure, ms));
    };
    measure();
    const timers = [80, 240, 700].map((ms) => window.setTimeout(measure, ms));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (content) ro.observe(content);
    if (footerEl) ro.observe(footerEl);
    window.addEventListener("resize", remeasureFresh);
    window.addEventListener("orientationchange", remeasureFresh);
    window.visualViewport?.addEventListener("resize", scheduleMeasure);
    return () => {
      ro.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", remeasureFresh);
      window.removeEventListener("orientationchange", remeasureFresh);
      window.visualViewport?.removeEventListener("resize", scheduleMeasure);
    };
  }, [footerEl, freeScroll]);

  const viewport: GameViewport = {
    footer: footerEl,
    height: box.height,
    width: box.width,
    short,
  };
  useEffect(() => {
    setGameViewport(viewport);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [footerEl, box.height, box.width, short]);

  return (
    <main
      className={`${unified ? "game-presentation" : ""} flex h-[100dvh] flex-col overflow-hidden bg-background`}
      style={{ "--game-accent": `var(--${game.key})` } as CSSProperties}
    >
      <div className="shrink-0 bg-background pt-[env(safe-area-inset-top)]">
        {unified ? (
          <GameHeader
            name={game.name}
            icon={<GameIcon game={game.key} size={22} />}
            archiveDate={archiveDate}
            timer={
              solutionView ? (
                "Rešitev"
              ) : !hideTimer ? (
                <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />
              ) : undefined
            }
            onRules={() => {
              track("explainer_opened", { source: "game_shell" }, { gameKey: game.key });
              setRulesOpen(true);
            }}
          />
        ) : (
          <header className="grid h-[52px] grid-cols-[1fr_auto_1fr] items-center border-b border-border px-3.5">
            <Link
              to={archiveDate ? "/arhiv" : "/"}
              search={archiveDate ? { d: archiveDate } : {}}
              aria-label={archiveDate ? "Nazaj v arhiv" : "Nazaj domov"}
              className="justify-self-start text-[22px] leading-none"
            >
              ←
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <GameIcon game={game.key} size={22} className="text-foreground" />
              <h1 className="truncate font-serif text-[17px] font-bold">{game.name}</h1>
            </div>
            <div className="flex items-center justify-self-end gap-2.5">
              {!hideTimer && !solutionView && (
                <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />
              )}
              {solutionView && (
                <span className="text-xs font-bold text-muted-foreground">Rešitev</span>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  track("explainer_opened", { source: "game_shell" }, { gameKey: game.key });
                  setRulesOpen(true);
                }}
                aria-label="Pravila"
                className="size-6 rounded-full border-[1.5px] border-foreground p-0 text-[13px] font-bold"
              >
                ?
              </Button>
            </div>
          </header>
        )}
        <div className="mx-auto w-full max-w-[600px] px-4 pt-2.5 lg:max-w-[560px]">
          {(DAILY_GAME_KEYS as readonly string[]).includes(game.key) && (
            <BrandBars variant="single" active={game.key} size="game" />
          )}
          {(unified ? title : puzzleTitle) && (
            <p
              className={
                unified
                  ? "game-puzzle-title"
                  : `${collapsed ? "mt-1.5" : "mt-3.5"} truncate text-center font-serif text-[16px] font-bold`
              }
            >
              {unified ? title : puzzleTitle}
            </p>
          )}
        </div>
      </div>

      {/* ===== Drsno igralno območje ===== */}
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Obvestila plavajo NAD igro pri DNU, da ne prekrivajo igralne površine. */}
        {(solutionView || showNudge) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl px-4 sm:px-5 md:px-8">
            {solutionView && (
              <div
                className="mb-3 border border-foreground bg-background px-3 py-2 eyebrow normal-case text-muted-foreground animate-fade-in"
                role="status"
              >
                Ogled rešitve — tvoj rezultat je zaklenjen in se ne spreminja.
              </div>
            )}

            {showNudge && (
              <div
                className="pointer-events-auto mb-3 flex items-center justify-between gap-3 border border-foreground bg-background px-3 py-2 animate-fade-in"
                role="status"
              >
                <span className="eyebrow normal-case text-muted-foreground">
                  Se je zataknilo? Namig ti odkrije naslednji korak.
                </span>
                <button
                  onClick={triggerHint}
                  className="eyebrow border-b border-foreground shrink-0"
                >
                  Uporabi namig
                </button>
              </div>
            )}
          </div>
        )}

        <div
          ref={contentRef}
          className="mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl px-4 sm:px-5 md:px-8 pb-2"
        >
          {/* Sledenje dejanjem znotraj igralne površine — brez vpliva na videz. */}
          <div
            className={unified ? "mt-3.5 space-y-3.5" : short ? "mt-1 space-y-2" : "mt-4 space-y-4"}
            onPointerDownCapture={() => {
              markActivity();
              tracker?.trackAction("interaction");
            }}
          >
            <GameViewportContext.Provider value={viewport}>
              <ShellHintContext.Provider value={hintCtx}>{children}</ShellHintContext.Provider>
            </GameViewportContext.Provider>
          </div>
        </div>
      </div>

      {/* ===== Fiksna noga (portal za GameActionBar) ===== */}
      <div ref={setFooterEl} className="shrink-0 bg-background" />
      {rulesOpen && (
        <GameRulesSheet
          game={game}
          startLabel="Razumem"
          onClose={() => setRulesOpen(false)}
          onConfirm={() => setRulesOpen(false)}
        />
      )}
    </main>
  );
}
