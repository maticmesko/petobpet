import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { GameKey } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { DAILY_GAME_ORDER, isDailyGame, nextDailyGame } from "@/lib/game-config";
import { useGameFlow, type DayPlay } from "@/lib/game-flow";
import { buildShareText, shareResult } from "@/lib/share";
import { computeScore } from "@/lib/scoring";
import { PuzzleSurvey } from "@/components/PuzzleSurvey";
import { surveyPlan } from "@/lib/analytics/survey";
import { FeedbackForm } from "@/components/FeedbackForm";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";

function playSuccessSound() {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t = now + i * 0.09;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1400);
  } catch {
    /* ignore */
  }
}

function playFailSound() {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(392, now);
    o.frequency.exponentialRampToValueAtTime(196, now + 0.4);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.55);
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    /* ignore */
  }
}

export interface ResultInfo {
  solved: boolean;
  gaveUp: boolean;
  totalMs: number;
  hintsUsed: number;
  mistakes: number;
  percentileFaster?: number;
  slowerCount?: number;
  rank?: number;
  fastestMs?: number;
  medianMs?: number;
  avgMs?: number;
  noHintsPct?: number;
  totalAttempts?: number;
  solvedCount?: number;
  earlyBird?: boolean;
  usedNoHints?: boolean;
  praise?: string;
  /** Vsebinska dejstva iz same uganke (npr. vrh pri Planinki, pesem pri Odmevu). */
  extraFacts?: Array<{ icon: ReactNode; title: string; body?: string }>;
  /** Glavna metrika igre — nadomesti privzeti "Čas: …". */
  metric?: { title: string; body?: string };
  /** Igra brez namigov (Odmev) — ne omenjaj namigov. */
  hideHintFacts?: boolean;
  /** Igra, kjer čas ni bistvo — ne hvali hitrosti. */
  hideTimeFacts?: boolean;
  /** Rezultat ni bil shranjen (igra za vajo). */
  practice?: boolean;
}

/** Skupni opis igre za zaključni zaslon (dnevne igre in križanke). */
export interface CompletionMeta {
  key: string;
  name: string;
  color: string;
  /** Ikona igre; če ni podana, uporabimo ikono dnevne igre. */
  icon?: ReactNode;
  /** Ali igra spada v dnevni peterček (peterček napredka, "Nadaljuj"). */
  daily?: boolean;
}

/** Luksuzno naraščanje števila (ease-out) ob prikazu rezultata. */
function useCountUp(target: number, duration = 1100, delay = 250): number {
  const [value, setValue] = useState(0);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    let start = 0;
    let cancelled = false;
    const tick = (t: number) => {
      if (cancelled) return;
      if (!start) start = t;
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else setValue(target);
    };
    const timer = setTimeout(() => {
      raf.current = requestAnimationFrame(tick);
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, duration, delay]);
  return value;
}

function Stat({
  label,
  target,
  format,
  delay,
}: {
  label: string;
  target: number;
  format: (v: number) => string;
  delay: number;
}) {
  const v = useCountUp(target, 1100, delay);
  return (
    <div
      className="flex-1 min-w-0 text-center animate-fade-in"
      style={{ animationDelay: `${delay}ms`, animationFillMode: "both" }}
    >
      <div className="font-serif text-[clamp(1.6rem,7vw,2.4rem)] font-black leading-none tabular-nums">
        {format(v)}
      </div>
      <div className="mt-1.5 eyebrow text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

/** Vedno pozitivna primerjava z drugimi igralci. */
function percentileLine(pct: number): string {
  const top = Math.max(1, 100 - pct);
  if (pct >= top) return `Boljši rezultat od ${pct} % današnjih igralcev.`;
  return `Med najboljših ${top} % današnjih igralcev.`;
}

export function ResultModal({
  meta,
  result,
  onClose,
  quiet,
}: {
  meta: CompletionMeta;
  result: ResultInfo;
  onClose: () => void;
  /** Ponovni ogled zaključka: brez zvoka, vibracij, ankete in 5/5 proslave. */
  quiet?: boolean;
}) {
  const game = meta;
  const daily = meta.daily ?? isDailyGame(meta.key);
  const flow = useGameFlow();
  const puzzleNumberForSurvey = useCurrentPuzzleNumber();
  const navigate = useNavigate();
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [slide, setSlide] = useState<1 | 2>(1);

  /** Uganka iz arhiva — igra se za vajo, a napredek dneva vseeno pokažemo. */
  const archive = flow.archiveDate ?? null;

  // Današnje stanje z upoštevanjem pravkar zaključene igre.
  const plays = useMemo(() => {
    const merged: Partial<Record<string, DayPlay>> = { ...flow.plays };
    if (daily && (!result.practice || archive)) {
      merged[game.key] = {
        solved: result.solved,
        gaveUp: result.gaveUp,
        totalMs: result.totalMs,
        hintsUsed: result.hintsUsed,
      };
    }
    return merged as GameFlowPlays;
  }, [flow.plays, game.key, result, daily, archive]);

  const solvedKeys = useMemo(
    () => new Set(DAILY_GAME_ORDER.filter((k) => plays[k]?.solved)),
    [plays],
  );
  const solvedCount = solvedKeys.size;
  const allDone = daily && solvedCount === DAILY_GAME_ORDER.length;
  const next = daily ? nextDailyGame(game.key, solvedKeys) : null;

  const netMs = Math.max(0, result.totalMs - result.hintsUsed * 30_000);
  const score = useMemo(
    () =>
      computeScore({
        solved: result.solved,
        gaveUp: result.gaveUp,
        durationMs: netMs,
        hintsUsed: result.hintsUsed,
      }),
    [result, netMs],
  );

  useEffect(() => {
    if (quiet) return;
    if (result.solved) {
      playSuccessSound();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate([30, 40, 30, 40, 80]);
        } catch {
          /* ignore */
        }
      }
    } else {
      playFailSound();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(120);
        } catch {
          /* ignore */
        }
      }
    }
  }, [result.solved, quiet]);

  // Anketa je drugi zaslon (slide 2) — pokaže se šele ob "Nadaljuj".
  const surveyDue =
    !quiet &&
    daily &&
    result.solved &&
    !result.practice &&
    !!surveyPlan(game.key, flow.date);

  // Zaključna animacija dneva se sproži samo enkrat, ob pravem prehodu na 5/5.
  useEffect(() => {
    if (quiet) return;
    if (!(allDone && result.solved && !result.practice)) return;
    let played = false;
    try {
      played = localStorage.getItem(`t5:celebrationPlayed:${flow.date}`) === "1";
    } catch {
      /* ignore */
    }
    if (played) return;
    try {
      sessionStorage.setItem("t5:celebrate", flow.date);
    } catch {
      /* ignore */
    }
  }, [allDone, result.solved, result.practice, flow.date, quiet]);

  async function doShare() {
    const text = daily
      ? buildShareText(flow.date, plays)
      : `Top5ob5 · ${game.name}\n${formatDuration(netMs)}` +
        (result.hintsUsed === 0 ? " · brez namigov" : ` · ${result.hintsUsed} namigov`) +
        `\n${score} točk`;
    const res = await shareResult(text);
    if (res === "copied") setShareMsg("Kopirano v odložišče");
    else if (res === "failed") setShareMsg("Deljenje ni uspelo");
    if (res !== "shared") setTimeout(() => setShareMsg(null), 2500);
  }

  function goNext() {
    if (next)
      navigate({
        to: "/igra/$game",
        params: { game: next.key },
        search: archive ? { d: archive } : {},
      });
    else if (archive) navigate({ to: "/arhiv", search: { d: archive } });
    else if (allDone) navigate({ to: "/", state: { celebrateDailyComplete: true } as never });
    else navigate({ to: "/" });
  }

  function primaryAction() {
    if (slide === 1 && surveyDue) {
      setSlide(2);
      return;
    }
    goNext();
  }

  const title = result.solved ? "Rešeno" : result.gaveUp ? "Rešitev razkrita" : "Zaključeno";
  const nextLabel = next
    ? `Nadaljuj: ${next.name} →`
    : archive
      ? "Nazaj v arhiv →"
      : allDone
        ? "Poglej današnji dan →"
        : "Nazaj domov →";

  const pct = typeof result.percentileFaster === "number" ? result.percentileFaster : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 animate-fade-in">
      <div className="flex w-full max-w-md sm:max-w-lg max-h-[calc(100dvh-1.5rem)] min-h-[min(30rem,calc(100dvh-1.5rem))] flex-col rounded-[var(--r-card)] border-2 border-foreground bg-background p-5 sm:p-6 animate-scale-in overflow-y-auto">
        {slide === 1 ? (
          <>
            <div className="flex flex-1 flex-col justify-center">
              <div className="flex justify-center animate-[popIn_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
                {meta.icon ?? (
                  <GameIcon game={game.key as GameKey} size={52} className="text-foreground" />
                )}
              </div>

              <h2
                className="mt-3 text-center font-serif text-[clamp(1.9rem,9vw,2.75rem)] font-black tracking-tight leading-[0.95] animate-fade-in"
                style={{ animationDelay: "0.12s", animationFillMode: "both" }}
              >
                {title}
              </h2>

              <div className="mt-5 flex items-start justify-between gap-3 border-t border-b border-foreground py-5">
                <Stat
                  label="točke"
                  target={score}
                  format={(v) => String(Math.round(v))}
                  delay={250}
                />
                <Stat
                  label="čas"
                  target={netMs}
                  format={(v) => formatDuration(v)}
                  delay={420}
                />
                <Stat
                  label={result.hintsUsed === 1 ? "namig" : "namigi"}
                  target={result.hintsUsed}
                  format={(v) => String(Math.round(v))}
                  delay={590}
                />
              </div>

              {result.solved && !result.practice && pct !== null && (
                <div
                  className="mt-4 text-center text-[13px] font-bold leading-snug animate-fade-in"
                  style={{ animationDelay: "0.8s", animationFillMode: "both" }}
                >
                  {percentileLine(pct)}
                </div>
              )}

              {result.practice && (
                <div className="mt-4 text-center eyebrow text-muted-foreground normal-case">
                  Igra za vajo — rezultat ni shranjen.
                </div>
              )}

              {daily && (
                <div
                  className="mt-5 flex flex-col items-center gap-2 animate-fade-in"
                  style={{ animationDelay: "0.9s", animationFillMode: "both" }}
                >
                  <BrandBars variant="progress" solved={[...solvedKeys] as never} size="md" />
                  <div className="eyebrow text-[10px] text-muted-foreground tabular-nums">
                    {solvedCount} / {DAILY_GAME_ORDER.length} {archive ? "tega dne" : "danes"}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-3">
              <button
                onClick={primaryAction}
                className="w-full border-2 border-foreground bg-foreground text-background py-3 eyebrow"
              >
                {nextLabel}
              </button>
              <div className="flex items-baseline justify-between">
                {daily ? (
                  <button
                    onClick={() => {
                      flow.viewSolution();
                      onClose();
                    }}
                    className="eyebrow text-muted-foreground hover:text-foreground"
                  >
                    Poglej rešitev
                  </button>
                ) : (
                  <span />
                )}
                <button
                  onClick={doShare}
                  className="eyebrow border-b border-foreground text-foreground"
                >
                  Deli
                </button>
              </div>
              {shareMsg && (
                <div className="text-center eyebrow text-muted-foreground normal-case" role="status">
                  {shareMsg}
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-border pt-3">
                <ReportIssueLink game={game} date={flow.date} />
                <button
                  onClick={onClose}
                  className="eyebrow text-muted-foreground hover:text-foreground"
                >
                  Zapri
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-1 flex-col justify-center">
              <PuzzleSurvey
                game={game}
                date={flow.date}
                puzzleNumber={puzzleNumberForSurvey}
                big
                onFinished={() => {}}
              />
            </div>
            <div className="mt-6">
              <button
                onClick={goNext}
                className="w-full border-2 border-foreground bg-foreground text-background py-3 eyebrow"
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        <style>{`
          @keyframes popIn {
            0% { transform: scale(0) rotate(-180deg); opacity: 0; }
            60% { transform: scale(1.15) rotate(6deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
        `}</style>
      </div>
    </div>
  );
}

type GameFlowPlays = Partial<Record<(typeof DAILY_GAME_ORDER)[number], DayPlay>>;

function ReportIssueLink({ game, date }: { game: { key?: string; name: string }; date: string }) {
  const n = useCurrentPuzzleNumber();
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <div className="w-full">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="eyebrow">Prijavi napako</span>
          <button
            onClick={() => setOpen(false)}
            className="eyebrow text-muted-foreground hover:text-foreground"
          >
            Prekliči
          </button>
        </div>
        <FeedbackForm
          kind="puzzle_issue"
          compact
          gameKey={game.key ?? null}
          gameName={game.name}
          editionDate={date}
          puzzleNumber={n ?? null}
        />
      </div>
    );
  }
  return (
    <button
      onClick={() => setOpen(true)}
      className="eyebrow text-muted-foreground hover:text-foreground"
    >
      Prijavi napako
    </button>
  );
}
