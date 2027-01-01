import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CrosswordKeyboard } from "./CrosswordKeyboard";
import { KEY_ROWS, missingLetters } from "@/lib/crossword/engine";
import type { CrosswordState } from "@/lib/crossword/use-crossword";
import type { CrosswordMeta } from "@/lib/crossword/config";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { isShortViewport } from "@/lib/use-board-scale";
import { GameHeader } from "@/components/GameHeader";
import { Button } from "@/components/ui/button";
import { useGameFlow } from "@/lib/game-flow";

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Enak cooldown kot pri obveznih petih igrah. */
import { HintButton, HINT_COOLDOWN_MS } from "@/components/HintButton";

/**
 * Narisana tipkovnica je privzeta povsod, razen na namizju (≥1280 px, miška, brez
 * zaslona na dotik). Uporabnik jo lahko kadarkoli ročno skrije ali prikaže.
 */
function useHardwareKeyboard() {
  const [auto, setAuto] = useState(false);
  const [manual, setManual] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px) and (pointer: fine) and (hover: hover)");
    const touch = (navigator.maxTouchPoints ?? 0) > 0;
    const apply = () => setAuto(mq.matches && !touch);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  const hw = manual ?? auto;
  return [hw, () => setManual(!hw)] as const;
}

/** Skupna ovojnica v slogu Top5ob5: utility vrstica, uredniška glava, tipkovnica. */
export function CrosswordShell({
  meta,
  state,
  children,
  onHelp,
  title,
}: {
  meta: CrosswordMeta;
  state: CrosswordState;
  children: ReactNode;
  onHelp: () => void;
  /** Naslov današnje križanke, kot pri ostalih igrah. */
  title?: string;
}) {
  const { archiveDate } = useGameFlow();
  const color = `var(--${meta.color})`;
  const pct = Math.round((state.filledCount / state.totalCount) * 100);
  const clue = state.cur;
  const [hwKeyboard, toggleKeyboard] = useHardwareKeyboard();
  // Črke, ki jih rešitev potrebuje, a jih na tipkovnici ni, se dodajo.
  const extraLetters = useMemo(() => missingLetters(state.g), [state.g]);
  const letters = useMemo(() => new Set([...KEY_ROWS.flat(), ...extraLetters]), [extraLetters]);

  // Glava/merilo se izbereta enkrat na velikost viewporta. Bannerji in posledična
  // sprememba višine igralnega dela ne smejo povzročiti preklapljanja med stanji.
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [short, setShort] = useState(false);
  const [fitScale, setFitScale] = useState(1);
  const fitRef = useRef<{ key: string; scale: number; collapsed: boolean; locked: boolean } | null>(
    null,
  );

  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const viewportKey = () => {
      const visual = window.visualViewport;
      const width = Math.round(visual?.width ?? window.innerWidth);
      const height = Math.round(visual?.height ?? window.innerHeight);
      return `${width}x${height}:${hwKeyboard ? "hw" : "touch"}`;
    };
    const measure = () => {
      const key = viewportKey();
      const prev = fitRef.current;
      const isShort = isShortViewport();
      setShort(isShort);
      if (prev?.key === key && prev.locked) return;

      const topGap = content
        ? Math.max(0, content.getBoundingClientRect().top - el.getBoundingClientRect().top)
        : 0;
      const needed = content?.scrollHeight ?? el.scrollHeight;
      const available = Math.max(0, el.clientHeight - topGap - 18);
      const ratio = needed > 0 ? available / (needed + 12) : 1;
      const scale = needed > 0 ? Math.max(0.58, Math.min(1, ratio)) : 1;
      const firstForViewport = prev?.key !== key;
      const wantCollapsed = isShort || (firstForViewport ? ratio < 0.82 : prev.collapsed);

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
    // Ob rotaciji zavržemo zaklenjeno merilo, da se mreža takoj prilagodi.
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
  }, [hwKeyboard]);

  // Namigi so neomejeni, a z 10-sekundnim premorom — enako kot pri glavnih igrah.
  const [hintSince, setHintSince] = useState(0);
  useEffect(() => {
    if (!hintSince) return;
    const t = setTimeout(() => setHintSince(0), HINT_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [hintSince]);
  const cooling = hintSince > 0;
  function triggerHint() {
    if (cooling || state.done || !state.cur) return;
    state.useHint();
    setHintSince(Date.now());
  }

  // Fizična tipkovnica: črke, vračalka, tabulator/puščice za menjavo gesla.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (state.done) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        state.backspace();
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        state.toggleDir();
        return;
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        state.stepWord(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        if (e.key === "ArrowRight") return;
        e.preventDefault();
        state.stepWord(1);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        state.stepWord(-1);
        return;
      }
      if (e.key.length === 1) {
        const ch = e.key.toUpperCase();
        if (letters.has(ch)) {
          e.preventDefault();
          state.typeLetter(ch);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, letters]);

  return (
    <main
      className="game-presentation flex h-[100dvh] flex-col overflow-hidden bg-background"
      style={{ ["--game-accent" as string]: `var(--${meta.color})` }}
    >
      {/* ===== Fiksna glava (6.3, brez peterčka in navodila) ===== */}
      <div
        className="shrink-0 bg-background pt-[env(safe-area-inset-top)]"
        data-collapsed={collapsed || undefined}
      >
        <GameHeader
          name={meta.name}
          icon={<CrosswordIcon variant={meta.variant} size={22} />}
          timer={state.locked ? "Rešitev" : fmt(state.elapsedMs)}
          onRules={onHelp}
          archiveDate={archiveDate}
        />
        <div className="mx-auto w-full max-w-[600px] px-4 pt-2.5 lg:max-w-[560px]">
          <div
            className="h-[3px] w-full overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label="Izpolnjenost mreže"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${pct}%`, backgroundColor: color }}
            />
          </div>
          {title?.trim() && !collapsed && <p className="game-puzzle-title">{title}</p>}
        </div>
      </div>

      {/* ===== Mreža — edini drsni del ===== */}
      <div
        ref={scrollRef}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
        // Mreža se meri po tem prostoru (cqw/cqh), da je vedno vidna cela.
        style={{ containerType: "size" }}
      >
        <div ref={contentRef} className="flex min-h-full flex-1 flex-col">
          {children}
        </div>

        {/* Obvestila plavajo pri dnu, da ne prekrivajo mreže. */}
        {(state.locked || (state.showWrong && !state.locked)) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8">
            {state.showWrong && !state.locked && (
              <div
                className="pointer-events-auto mb-3 flex items-center justify-between gap-3 border border-foreground bg-background px-3 py-2 animate-fade-in"
                role="status"
              >
                <span className="eyebrow normal-case text-muted-foreground">
                  Križanka vsebuje napake — napačne črke so označene rdeče.
                </span>
              </div>
            )}
            {state.locked && (
              <div
                className="mb-3 border border-foreground bg-background px-3 py-2 eyebrow normal-case text-muted-foreground animate-fade-in"
                role="status"
              >
                Ogled rešitve — tvoj rezultat je zaklenjen in se ne spreminja.
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===== Fiksna noga: geslo + tipkovnica ===== */}
      <div className="shrink-0 bg-background">
        <div className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8">
          <div className="flex items-center gap-2 rule-top py-2.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => state.stepWord(-1)}
              aria-label="Prejšnje geslo"
              className="h-12 w-10 shrink-0 text-2xl leading-none text-muted-foreground active:opacity-60"
            >
              ‹
            </Button>
            <div className="min-w-0 flex-1 text-center">
              <div className="eyebrow text-muted-foreground">
                {clue
                  ? `${clue.num ? `${clue.num} · ` : ""}${clue.dir === "H" ? "Vodoravno" : "Navpično"} · ${clue.len} črk`
                  : "Geslo"}
              </div>
              <div
                className={`mt-1 font-sans font-medium leading-snug ${
                  clue && clue.clue.length > 60 ? "text-[14px]" : "text-[16px]"
                }`}
              >
                {clue ? clue.clue : hwKeyboard ? "Klikni v mrežo in tipkaj" : "Dotakni se mreže"}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => state.stepWord(1)}
              aria-label="Naslednje geslo"
              className="h-12 w-10 shrink-0 text-2xl leading-none text-muted-foreground active:opacity-60"
            >
              ›
            </Button>
            {!state.locked && (
              <HintButton
                since={hintSince}
                onUse={triggerHint}
                disabled={!state.cur || state.done}
                pulse={state.showWrong}
                className="w-[88px] shrink-0"
              />
            )}
          </div>
        </div>

        {!hwKeyboard ? (
          <>
            {/* Na telefonu ni gumba za skrivanje (tam tipkovnica vedno ostane);
                na tablici in računalniku je majhen, nad tipkovnico. */}
            <div className="hidden justify-end px-5 pb-1 sm:flex md:px-8">
              <button
                type="button"
                onClick={toggleKeyboard}
                className="font-sans text-[13px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Skrij tipkovnico
              </button>
            </div>
            <CrosswordKeyboard
              onLetter={state.typeLetter}
              onDelete={state.backspace}
              onToggleDir={state.toggleDir}
              dir={state.cur?.dir ?? null}
              canToggleDir={state.canToggleDir}
              disabled={state.done}
              extraLetters={extraLetters}
            />
          </>
        ) : (
          <div
            className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-5 pt-1 sm:max-w-2xl md:max-w-3xl md:px-8 lg:max-w-3xl"
            style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
          >
            <span className="eyebrow normal-case tracking-normal text-muted-foreground">
              Tipkajte s tipkovnico · Tab za naslednje geslo · preslednica za smer · ⌫ za popravek
            </span>
            <button
              type="button"
              onClick={toggleKeyboard}
              className="shrink-0 font-sans text-[13px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Pokaži tipkovnico
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
