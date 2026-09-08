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
import { GameViewportContext, setGameViewport, type GameViewport } from "@/lib/game-viewport";
import { isShortViewport } from "@/lib/use-board-scale";
import { useGameFlow } from "@/lib/game-flow";
import { formatDayMonthShortUpper } from "@/lib/time";
import { GameHintContext, HintButton, type HintApi } from "@/lib/game-hint";


const HINT_COOLDOWN_MS = 10_000;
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
  hintCooldownMs = HINT_COOLDOWN_MS,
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
  /** Premor med namigi (ms). Privzeto 10 s. */
  hintCooldownMs?: number;
  onGiveUp?: () => void;
  hideTimer?: boolean;
  puzzleTitle?: string;
  /** Uganka je rešena: vsebina se ne stiska več, dovoljeno je normalno drsenje. */
  freeScroll?: boolean;
  children: ReactNode;
}) {
  const solutionView = useSolutionView();
  const archiveDate = useGameFlow().archiveDate ?? null;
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
    setCooldownUntil(Date.now() + Math.max(0, hintCooldownMs));
    setNow(Date.now());
    setHintPulse(true);
    setTimeout(() => setHintPulse(false), 700);
  }

  const showNudge = nudge && !!onHint && !cooling && !solutionView;

  // Akcijska vrstica igre javi, da gumb NAMIG prikazuje sama.
  const [hintClaimed, setHintClaimed] = useState(false);
  const hintApi: HintApi = {
    available: !!onHint && !solutionView,
    cooling,
    remaining,
    trigger: triggerHint,
    claim: setHintClaimed,
    nudge: showNudge || hintPulse,
  };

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
  const fitRef = useRef<{ key: string; scale: number; collapsed: boolean; locked: boolean } | null>(null);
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
    <main className="flex h-[100dvh] flex-col overflow-hidden bg-background">
      {/* ===== Fiksna glava ===== */}
      <div className="shrink-0 bg-background">
        <div
          className="mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl px-4 sm:px-5 md:px-8"
          style={{ paddingTop: short ? "max(0.25rem, env(safe-area-inset-top))" : "max(0.75rem, env(safe-area-inset-top))" }}
        >
          {/* Utility bar — nikoli se ne prelomi ali odreže na ozkih zaslonih */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 eyebrow">
            {archiveDate ? (
              <Link
                to="/arhiv"
                search={{ d: archiveDate }}
                className="min-w-0 truncate text-muted-foreground hover:text-foreground"
              >
                ← Arhiv · {formatDayMonthShortUpper(archiveDate)}
              </Link>
            ) : (
              <Link
                to="/"
                className="min-w-0 truncate text-muted-foreground hover:text-foreground"
              >
                ← Domov
              </Link>
            )}
            <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
              {!hideTimer && !solutionView && (
                <ElapsedTimer startedAt={startedAt} penaltyMs={penaltyMs} />
              )}
              {solutionView && <span className="text-muted-foreground">Rešitev</span>}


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
                <span className="sm:hidden">Pravila</span>
                <span className="hidden sm:inline">Kako igrati</span>
              </button>
            </div>
          </div>

          <header
            className={`border-t border-b border-foreground transition-all duration-200 ${
              short ? "mt-1 py-1" : collapsed ? "mt-2 py-1.5" : "mt-4 py-3.5"
            }`}
          >
            <div className="flex items-center gap-2 eyebrow" style={{ color }}>
              <GameIcon
                game={game.key}
                size={collapsed ? 16 : 20}
                className="shrink-0 text-foreground"
              />
              {puzzleTitle ? (
                <span className="whitespace-nowrap">{game.name}</span>
              ) : (
                <h1 className="m-0 whitespace-nowrap p-0 text-[length:inherit] font-[inherit] leading-[inherit] tracking-[inherit]">
                  {game.name}
                </h1>
              )}
              <PuzzleNumberBadge />
            </div>
            {puzzleTitle &&
              (collapsed ? (
                <h1 className="mt-0.5 truncate eyebrow normal-case tracking-normal text-muted-foreground">
                  {puzzleTitle}
                </h1>
              ) : (
                <h1 className="mt-2 game-title animate-fade-in">{puzzleTitle}</h1>
              ))}

            {!collapsed && (DAILY_GAME_KEYS as readonly string[]).includes(game.key) && (
              <div className="mt-3">
                <BrandBars variant="single" active={game.key} size="sm" />
              </div>
            )}
          </header>
        </div>
      </div>

      {/* ===== Drsno igralno območje ===== */}
      <div
        ref={scrollRef}
        className={`relative min-h-0 flex-1 overscroll-contain ${freeScroll ? "overflow-y-auto" : "overflow-hidden"}`}
      >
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
                <button onClick={triggerHint} className="eyebrow border-b border-foreground shrink-0">
                  Uporabi namig
                </button>
              </div>
            )}
          </div>
        )}


        <div
          ref={contentRef}
          className="mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl px-4 sm:px-5 md:px-8 pb-2"
          style={{
            transform: fitScale < 0.999 ? `scale(${fitScale})` : undefined,
            transformOrigin: "top center",
          }}
        >
          {/* Sledenje dejanjem znotraj igralne površine — brez vpliva na videz. */}
          <div
            className={short ? "mt-1 space-y-2" : "mt-4 space-y-4"}
            onPointerDownCapture={() => {
              markActivity();
              tracker?.trackAction("interaction");
            }}
          >
            <GameHintContext.Provider value={hintApi}>
              <GameViewportContext.Provider value={viewport}>
                {children}
              </GameViewportContext.Provider>
            </GameHintContext.Provider>
          </div>
        </div>
      </div>


      {/* ===== Fiksna noga (portal za GameActionBar) ===== */}
      {hintApi.available && !hintClaimed && (
        <div className="shrink-0 bg-background">
          <div
            className="mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl px-4 sm:px-5 md:px-8 pt-2"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-stretch border-t border-border pt-3">
              <HintButton api={hintApi} />
            </div>
          </div>
        </div>
      )}
      <div ref={setFooterEl} className="shrink-0 bg-background" />
    </main>
  );
}


function PuzzleNumberBadge() {
  const n = useCurrentPuzzleNumber();
  if (!n) return null;
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      · {formatPuzzleNumber(n)}
    </span>
  );
}
