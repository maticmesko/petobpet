import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DAILY_GAME_KEYS, getGame, type GameKey } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import {
  PovezaveStory,
  CasovnicaStory,
  VijugaStory,
  OdmevStory,
  PlaninkaStory,
} from "./stories";

/**
 * »Kako igrati« kot vodena celozaslonska zgodba (v slogu storyjev).
 * Uporabnik napreduje z enim klikom; učne uganke reši en sam dotik.
 * Ne vpliva na prave točke, čas, namige, niz ali dnevni napredek.
 */

type SlideId =
  | "kaj"
  | "pet"
  | "ura"
  | "uredništvo"
  | "jezik"
  | GameKey
  | "konec";

const SLIDES: SlideId[] = [
  "kaj",
  "pet",
  "ura",
  "uredništvo",
  "jezik",
  "povezave",
  "casovnica",
  "vijuga",
  "odmev",
  "planinka",
  "konec",
];

const GAME_SUCCESS: Record<string, string> = {
  povezave: "Povezave rešene!",
  casovnica: "Vse ob svojem času.",
  vijuga: "Vse besede najdene!",
  odmev: "Odmev zadet!",
  planinka: "Na vrhu!",
};

const GAME_HINT: Record<string, string> = {
  povezave: "Še en mesec do cele skupine.",
  casovnica: "Še zadnji dogodek postavi na svoje mesto.",
  vijuga: "Še E in posije SONCE.",
  odmev: "To je ta. Samo potrdi.",
  planinka: "Še korak do vrha.",
};

function isGame(id: SlideId): id is GameKey {
  return (DAILY_GAME_KEYS as string[]).includes(id);
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

export function HowToStory({
  startAt,
  inline,
  onClose,
  onFinish,
}: {
  /** Renderiraj brez portala (SSR-varno) — za samostojno stran /kako-igrati. */
  inline?: boolean;
  /** Skoči na učno uganko določene igre. */
  startAt?: GameKey;
  onClose: () => void;
  /** Klik na »Zdaj gremo zares.« */
  onFinish: () => void;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(() => {
    const i = startAt ? SLIDES.indexOf(startAt) : 0;
    return i < 0 ? 0 : i;
  });
  const [solvedKeys, setSolvedKeys] = useState<GameKey[]>([]);
  const [slideSolved, setSlideSolved] = useState(false);
  const lockRef = useRef(0);
  const [mounted, setMounted] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const slide = SLIDES[index];

  const advance = useCallback(() => {
    const now = Date.now();
    if (now - lockRef.current < 420) return;
    lockRef.current = now;
    setSlideSolved(false);
    setIndex((i) => Math.min(i + 1, SLIDES.length - 1));
  }, []);

  // Zaklep drsenja + fokus + tipkovnica
  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    hostRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Po pravilni potezi: uspeh ~800 ms, nato samodejno naprej.
  const solveCurrent = useCallback(() => {
    if (!isGame(slide) || slideSolved) return;
    setSlideSolved(true);
    setSolvedKeys((s) => (s.includes(slide) ? s : [...s, slide]));
    window.setTimeout(() => advance(), reduce ? 400 : 850);
  }, [slide, slideSolved, advance, reduce]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
        e.preventDefault();
        if (isGame(slide)) {
          if (!slideSolved) solveCurrent();
        } else if (slide !== "konec") {
          advance();
        } else {
          onFinish();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide, slideSolved, advance, onClose, onFinish]);

  const bars = useMemo(
    () =>
      DAILY_GAME_KEYS.map((k) => ({
        key: k,
        name: getGame(k)!.name,
        on: solvedKeys.includes(k),
      })),
    [solvedKeys],
  );

  const gameMeta = isGame(slide) ? getGame(slide)! : null;
  const color = gameMeta ? `var(--${gameMeta.color})` : "var(--foreground)";

  const node = (
    <div
      ref={hostRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Kako igrati Top5ob5"
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-background"
      style={{
        height: "100dvh",
        backgroundImage:
          "repeating-linear-gradient(45deg, color-mix(in oklch, var(--foreground) 3%, transparent) 0 8px, transparent 8px 16px)",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {/* Napredek + zapri */}
      <div className="flex items-center gap-3 px-5 pt-3 md:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-1" aria-hidden>
          {SLIDES.map((s, i) => (
            <span
              key={s}
              className="h-[3px] flex-1 rounded-sm"
              style={{
                backgroundColor:
                  i < index
                    ? "var(--foreground)"
                    : i === index
                      ? "var(--foreground)"
                      : "color-mix(in oklch, var(--foreground) 18%, transparent)",
                opacity: i === index ? 1 : i < index ? 0.55 : 1,
              }}
            />
          ))}
        </div>
        <button
          onClick={onClose}
          aria-label="Zapri predstavitev"
          className="shrink-0 text-lg leading-none text-muted-foreground hover:text-foreground"
        >
          ✕
        </button>
      </div>

      {/* Vsebina */}
      <div
        className="flex flex-1 flex-col overflow-hidden px-5 md:px-8"
        onClick={() => {
          if (isGame(slide)) {
            if (!slideSolved) solveCurrent();
          } else if (slide !== "konec") {
            advance();
          }
        }}
      >
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-4">
          {gameMeta ? (
            <div key={slide} className="animate-fade-in">
              <div className="flex items-center justify-between gap-3">
                <span className="eyebrow text-muted-foreground">Vaja</span>
                <span className="eyebrow" style={{ color }}>
                  {gameMeta.name}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3 border-b border-foreground pb-3">
                <GameIcon game={gameMeta.key} size={30} className="shrink-0 text-foreground" />
                <h2 className="font-serif text-2xl font-black leading-[0.95] tracking-tight md:text-3xl">
                  {gameMeta.name}
                </h2>
              </div>
              <div className="mt-4">
                {slide === "povezave" && (
                  <PovezaveStory color={color} solved={slideSolved} onSolve={solveCurrent} />
                )}
                {slide === "casovnica" && (
                  <CasovnicaStory color={color} solved={slideSolved} onSolve={solveCurrent} />
                )}
                {slide === "vijuga" && (
                  <VijugaStory color={color} solved={slideSolved} onSolve={solveCurrent} />
                )}
                {slide === "odmev" && (
                  <OdmevStory color={color} solved={slideSolved} onSolve={solveCurrent} />
                )}
                {slide === "planinka" && (
                  <PlaninkaStory color={color} solved={slideSolved} onSolve={solveCurrent} />
                )}
              </div>
            </div>
          ) : slide === "konec" ? (
            <Finale bars={bars} onFinish={onFinish} />
          ) : (
            <IntroSlide id={slide} key={slide} />
          )}
        </div>
      </div>

      {/* Noga */}
      <div className="border-t border-border px-5 pb-3 pt-3 md:px-8">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden>
            {bars.map((b) => (
              <span
                key={b.key}
                className="h-[3px] w-4 rounded-sm"
                style={{
                  backgroundColor: b.on ? `var(--${b.key})` : "var(--muted)",
                  transition: "background-color 300ms ease",
                }}
              />
            ))}
          </div>
          <div className="min-h-4 text-right text-[11px] text-muted-foreground">
            {gameMeta
              ? slideSolved
                ? GAME_SUCCESS[slide]
                : GAME_HINT[slide]
              : slide === "konec"
                ? ""
                : "Tapni za naprej."}
          </div>
        </div>
      </div>
    </div>
  );

  if (inline) return node;
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(node, document.body);
}

/* ───────────────────────────── uvodni zasloni ───────────────────────────── */

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-serif text-[2.1rem] font-black leading-[0.95] tracking-[-0.03em] md:text-5xl">
      {children}
    </h2>
  );
}

function Sub({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm leading-snug text-muted-foreground">{children}</p>;
}

function IntroSlide({ id }: { id: SlideId }) {
  if (id === "kaj") {
    return (
      <div className="animate-fade-in text-center">
        <h2 className="font-serif text-5xl font-black tracking-[-0.03em] md:text-7xl">
          Top5<span className="font-normal italic tracking-[-0.01em]">ob</span>5
        </h2>
        <div className="mt-5 flex justify-center gap-2" aria-hidden>
          {DAILY_GAME_KEYS.map((k, i) => (
            <span
              key={k}
              className="animate-fade-in h-1.5 w-8 rounded-sm md:w-12"
              style={{ backgroundColor: `var(--${k})`, animationDelay: `${150 + i * 130}ms` }}
            />
          ))}
        </div>
        <div className="mt-8 border-t-2 border-b border-foreground py-5">
          <Title>Kaj je Top5ob5?</Title>
        </div>
        <Sub>Dnevna izdaja slovenskih miselnih ugank. Ena za vse, vsak dan.</Sub>
      </div>
    );
  }

  if (id === "pet") {
    return (
      <div className="animate-fade-in">
        <Title>Pet novih ugank. Vsak dan.</Title>
        <ul className="mt-5 divide-y divide-border border-t border-b border-border">
          {DAILY_GAME_KEYS.map((k, i) => {
            const g = getGame(k)!;
            return (
              <li
                key={k}
                className="animate-fade-in grid grid-cols-[3px_auto_minmax(0,1fr)] items-center gap-3 py-2.5"
                style={{ animationDelay: `${i * 140}ms` }}
              >
                <span
                  aria-hidden
                  className="h-7 rounded-sm"
                  style={{ backgroundColor: `var(--${g.color})` }}
                />
                <GameIcon game={k} size={24} className="shrink-0 text-foreground" />
                <span className="font-serif text-lg font-bold">{g.name}</span>
              </li>
            );
          })}
        </ul>
        <Sub>Tvoj cilj: reši vseh pet in zberi 5/5.</Sub>
      </div>
    );
  }

  if (id === "ura") return <ClockSlide />;

  if (id === "uredništvo") {
    const steps = ["Izbor", "Preverjanje", "Podpis"];
    return (
      <div className="animate-fade-in">
        <Title>Vsaka izdaja gre skozi uredniške roke.</Title>
        <ul className="mt-5 divide-y divide-border border-t border-b border-border">
          {steps.map((s, i) => (
            <li
              key={s}
              className="animate-fade-in flex items-baseline justify-between gap-3 py-3"
              style={{ animationDelay: `${i * 320}ms` }}
            >
              <span className="text-sm">{s}</span>
              <span className="eyebrow" style={{ color: "var(--planinka)" }}>
                ✓
              </span>
            </li>
          ))}
        </ul>
        <p
          className="animate-fade-in mt-4 font-serif text-[13px] italic text-muted-foreground"
          style={{ animationDelay: "980ms" }}
        >
          Danes pripravilo{" "}
          <span className="font-semibold not-italic text-foreground">Uredništvo Top5ob5</span>
        </p>
        <Sub>Vsak dan uredniško izbrane in preverjene uganke.</Sub>
      </div>
    );
  }

  // jezik
  const word = "ČEŠNJA".split("");
  return (
    <div className="animate-fade-in">
      <Title>V slovenščini.</Title>
      <div className="mt-6 flex justify-center gap-1" aria-hidden>
        {word.map((ch, i) => {
          const special = ch === "Č" || ch === "Š" || ch === "Ž";
          return (
            <span
              key={i}
              className="animate-scale-in font-serif text-4xl font-black md:text-5xl"
              style={{
                animationDelay: `${i * 120}ms`,
                color: special ? "var(--vijuga)" : "var(--foreground)",
                transform: special ? "rotate(-6deg)" : undefined,
                display: "inline-block",
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <Sub>Tudi šumniki pridejo na svoj račun.</Sub>
    </div>
  );
}

function ClockSlide() {
  const [tick, setTick] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setTick(true), 900);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="animate-fade-in text-center">
      <Title>Vsak dan ob 5.00.</Title>
      <div
        className="mt-6 font-serif text-6xl font-black tabular-nums tracking-tight md:text-7xl"
        style={{ transition: "opacity 300ms ease" }}
      >
        {tick ? "5.00" : "4.59"}
      </div>
      {tick && (
        <div className="animate-fade-in mt-4 border-t-2 border-b border-foreground py-3">
          <span className="eyebrow" style={{ color: "var(--casovnica)" }}>
            Nova dnevna izdaja
          </span>
        </div>
      )}
      <Sub>Uganke zgodaj vstanejo. Tebi ni treba. Rešuješ lahko kadarkoli čez dan.</Sub>
    </div>
  );
}

/* ───────────────────────────── zaključek ───────────────────────────── */

function Finale({
  bars,
  onFinish,
}: {
  bars: { key: GameKey; name: string; on: boolean }[];
  onFinish: () => void;
}) {
  return (
    <div className="animate-fade-in text-center">
      <div className="space-y-2">
        {bars.map((b, i) => (
          <div
            key={b.key}
            className="animate-fade-in flex items-center gap-3"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <span
              className="h-2 flex-1 rounded-sm"
              style={{ backgroundColor: `var(--${b.key})` }}
              aria-hidden
            />
            <span className="eyebrow shrink-0 text-muted-foreground">{b.name} ✓</span>
          </div>
        ))}
      </div>

      <div className="mt-7 border-t-2 border-b border-foreground py-5">
        <h2 className="font-serif text-5xl font-black tracking-[-0.03em] md:text-6xl">To je to!</h2>
      </div>
      <p className="mt-4 text-sm leading-snug text-muted-foreground">
        Uspešno si rešil vseh pet uvodnih ugank.
      </p>
      <p className="mt-1 font-serif text-lg font-bold">Zdaj pa današnja petka.</p>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onFinish();
        }}
        className="mt-6 w-full border-2 border-foreground bg-foreground py-3 eyebrow text-background"
      >
        Zdaj gremo zares.
      </button>
    </div>
  );
}
