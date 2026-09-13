import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CrosswordKeyboard } from "./CrosswordKeyboard";
import { QWERTZ_ROWS } from "@/lib/crossword/engine";
import type { CrosswordState } from "@/lib/crossword/use-crossword";
import type { CrosswordMeta } from "@/lib/crossword/config";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { isShortViewport } from "@/lib/use-board-scale";
import { ThemeToggle } from "@/components/ThemeToggle";

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const LETTERS = new Set(QWERTZ_ROWS.flat());

/** Enak cooldown kot pri obveznih petih igrah. */
const HINT_COOLDOWN_MS = 10_000;

/** Na večjih zaslonih z miško uporabljamo pravo tipkovnico, na dotik pa narisano. */
function useHardwareKeyboard() {
  const [hw, setHw] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (pointer: fine)");
    const apply = () => setHw(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    // Hibridi (Surface, iPad s tipkovnico): ob prvi pravi tipki skrij narisano
    // tipkovnico, ob prvem dotiku pa jo vrni.
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === "Backspace" || e.key === "Tab") setHw(true);
    };
    const onTouch = () => setHw(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouch, { passive: true });
    return () => {
      mq.removeEventListener("change", apply);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouch);
    };
  }, []);
  return hw;
}


/** Skupna ovojnica v slogu Top5ob5: utility vrstica, uredniška glava, tipkovnica. */
export function CrosswordShell({
  meta,
  state,
  children,
  onHelp,
}: {
  meta: CrosswordMeta;
  state: CrosswordState;
  children: ReactNode;
  onHelp: () => void;
}) {
  const color = `var(--${meta.color})`;
  const pct = Math.round((state.filledCount / state.totalCount) * 100);
  const clue = state.cur;
  const hwKeyboard = useHardwareKeyboard();

  // Glava/merilo se izbereta enkrat na velikost viewporta. Bannerji in posledična
  // sprememba višine igralnega dela ne smejo povzročiti preklapljanja med stanji.
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [short, setShort] = useState(false);
  const [fitScale, setFitScale] = useState(1);
  const fitRef = useRef<{ key: string; scale: number; collapsed: boolean; locked: boolean } | null>(null);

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
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (cooldownUntil <= now) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [cooldownUntil, now]);
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const cooling = remaining > 0;
  function triggerHint() {
    if (cooling || state.done || !state.cur) return;
    state.useHint();
    setCooldownUntil(Date.now() + HINT_COOLDOWN_MS);
    setNow(Date.now());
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
        if (LETTERS.has(ch)) {
          e.preventDefault();
          state.typeLetter(ch);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  return (
    <main className="flex h-[100dvh] flex-col overflow-hidden bg-background">
      {/* ===== Fiksna glava ===== */}
      <div className="shrink-0 bg-background">
        <div
          className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8"
          style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
        >
          {/* Utility bar — enaka kot pri glavnih petih igrah */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 eyebrow">
            <Link to="/" className="min-w-0 truncate text-muted-foreground hover:text-foreground">
              ← Domov
            </Link>
            <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
              {!state.locked && (
                <span className="tabular-nums text-muted-foreground">{fmt(state.elapsedMs)}</span>
              )}
              {state.locked ? (
                <span className="text-muted-foreground">Rešitev</span>
              ) : (
                <button
                  onClick={triggerHint}
                  disabled={!state.cur || state.done || cooling}
                  className={`eyebrow disabled:opacity-40 disabled:cursor-not-allowed ${
                    state.showWrong && !cooling
                      ? "text-foreground border-b-2 border-foreground pulse"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={cooling ? `Še ${remaining} s` : "Namig"}
                >
                  {cooling ? `Namig ${remaining}s` : "Namig"}
                </button>
              )}
              <button
                onClick={onHelp}
                aria-label="Kako igrati"
                title="Kako igrati"
                className="eyebrow text-muted-foreground hover:text-foreground"
              >
                <span className="sm:hidden">Pravila</span>
                <span className="hidden sm:inline">Kako igrati</span>
              </button>
              <ThemeToggle className="-mr-1" />
            </div>
          </div>

          <header
            className={`border-t border-b border-foreground transition-all duration-200 ${
              short ? "mt-1 py-1" : collapsed ? "mt-2 py-1.5" : "mt-4 py-3.5"
            }`}
          >
            <div className="flex items-center gap-2 eyebrow" style={{ color }}>
              <CrosswordIcon
                variant={meta.variant}
                size={collapsed ? 16 : 20}
                className="shrink-0 text-foreground"
              />
              <span className="whitespace-nowrap">Križanka</span>
            </div>
            {collapsed ? (
              <h1 className="mt-0.5 truncate eyebrow normal-case tracking-normal text-muted-foreground">
                {meta.name}
              </h1>
            ) : (
              <h1 className="mt-2 game-title animate-fade-in">{meta.name}</h1>
            )}

          </header>


          <div className="mt-3 h-[2px] w-full bg-border">
            <div
              className="h-full transition-[width] duration-300"
              style={{ width: `${pct}%`, backgroundColor: color }}
            />
          </div>
        </div>
      </div>

      {/* ===== Mreža — edini drsni del ===== */}
      <div
        ref={scrollRef}
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain"
      >
        <div
          ref={contentRef}
          className="flex min-h-full flex-1 flex-col"
          style={{
            transform: fitScale < 0.999 ? `scale(${fitScale})` : undefined,
            transformOrigin: "top center",
          }}
        >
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
                <button
                  onClick={triggerHint}
                  disabled={!state.cur || cooling}
                  className="eyebrow shrink-0 underline underline-offset-4 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {cooling ? `Namig ${remaining}s` : "Namig"}
                </button>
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
      <div
        className="shrink-0 bg-background"
        style={{ paddingBottom: hwKeyboard ? undefined : "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8">
          <div className="flex items-center gap-2 rule-top py-2.5">
            <button
              onClick={() => state.stepWord(-1)}
              aria-label="Prejšnje geslo"
              className="h-10 w-8 shrink-0 text-2xl leading-none text-muted-foreground active:opacity-60"
            >
              ‹
            </button>
            <div className="min-w-0 flex-1 text-center">
              <div className="eyebrow text-muted-foreground">
                {clue
                  ? `${clue.num ? `${clue.num} · ` : ""}${clue.dir === "H" ? "Vodoravno" : "Navpično"} · ${clue.len} črk`
                  : "Geslo"}
              </div>
              <div className="mt-1 font-serif text-[17px] md:text-lg leading-snug">
                {clue ? clue.clue : hwKeyboard ? "Kliknite v mrežo in tipkajte" : "Dotaknite se mreže"}
              </div>
            </div>
            <button
              onClick={() => state.stepWord(1)}
              aria-label="Naslednje geslo"
              className="h-10 w-8 shrink-0 text-2xl leading-none text-muted-foreground active:opacity-60"
            >
              ›
            </button>
          </div>
        </div>

        {!hwKeyboard && (
          <CrosswordKeyboard
            onLetter={state.typeLetter}
            onDelete={state.backspace}
            disabled={state.done}
          />
        )}

        {hwKeyboard && (
          <div className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pb-4 pt-1 eyebrow normal-case tracking-normal text-muted-foreground">
            Tipkajte s tipkovnico · Tab za naslednje geslo · ⌫ za popravek
          </div>
        )}
      </div>
    </main>
  );
}

