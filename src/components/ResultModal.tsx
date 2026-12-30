import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { GameKey } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { DAILY_GAME_ORDER, isDailyGame, nextDailyGame } from "@/lib/game-config";
import { useGameFlow, type DayPlay } from "@/lib/game-flow";
import { buildShareText } from "@/lib/share";
import { computeScore } from "@/lib/scoring";
import { PuzzleSurvey } from "@/components/PuzzleSurvey";
import { surveyPlan } from "@/lib/analytics/survey";
import { FeedbackForm } from "@/components/FeedbackForm";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";
import { ACTION_BTN, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { Button } from "@/components/ui/button";
import { ShareSheet } from "@/components/ShareSheet";
import { adaptResult } from "@/lib/result-presentation";
import { isResultGame, MAX_DURATION_MS } from "@/lib/extra/results";
import { sendExtraResults } from "@/lib/extra/send-results";
import { readStreakMirror } from "@/lib/streak-client";
import { readAdventPlay, markAdventSolved, clearAdventPlay } from "@/lib/advent";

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
  /** Točke, kadar jih igra računa po svoje. */
  score?: number;
  /** Delež opravljenega (0–1) pri igrah z delnim rezultatom. */
  progress?: number;
  /** Lasten naslov zaključka (npr. dosežena stopnja). */
  headline?: string;
  /** Dodatna vrstica za deljenje. */
  shareLine?: string;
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
  /** Only show scoring/streaks where these are actually tracked. */
  hideScore?: boolean;
  hideStreak?: boolean;
  canViewSolution?: boolean;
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
  const [shareOpen, setShareOpen] = useState(false);
  const [slide, setSlide] = useState<1 | 2>(1);
  const [streak, setStreak] = useState<number | null>(null);

  useEffect(() => {
    const current = readStreakMirror()?.current;
    if (typeof current === "number") setStreak(current);
    const onStreak = (event: Event) => {
      const detail = (event as CustomEvent<{ current?: number }>).detail;
      if (typeof detail?.current === "number") setStreak(detail.current);
    };
    window.addEventListener("top5:streak-state", onStreak);
    return () => window.removeEventListener("top5:streak-state", onStreak);
  }, []);

  /** Uganka iz arhiva — igra se za vajo, a napredek dneva vseeno pokažemo. */
  const archive = flow.archiveDate ?? null;
  /** Igra, odprta iz adventnega okenca: zaključek vodi nazaj k smrečici. */
  const [adventPlay] = useState(() => readAdventPlay(game.key));
  useEffect(() => {
    if (adventPlay && result.solved) markAdventSolved(adventPlay.d);
  }, [adventPlay, result.solved]);
  // Rešena adventna igra: po kratkem ogledu rezultata samodejno nazaj k smrečici, kjer zasveti lučka.
  useEffect(() => {
    if (!adventPlay || !result.solved) return;
    const t = setTimeout(() => {
      clearAdventPlay();
      navigate({ href: `/advent?celebrate=${adventPlay.d}` });
    }, 3500);
    return () => clearTimeout(t);
  }, [adventPlay, result.solved]);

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

  // Dnevnim igram in Preklopu strežnik prišteje 30 s na namig, dodatne igre merijo čisti čas.
  const penalized = daily || game.key === "flux";
  const solveMs = Math.max(0, result.totalMs - (penalized ? result.hintsUsed * 30_000 : 0));
  const scoredMs = Math.max(0, result.totalMs);
  const score = useMemo(
    () =>
      result.score ??
      computeScore({
        solved: result.solved,
        gaveUp: result.gaveUp,
        durationMs: scoredMs,
        hintsUsed: result.hintsUsed,
      }),
    [result, scoredMs],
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

  // Rezultat dodatne igre shranimo za statistiko, samo ob pravem zaključku.
  const recorded = useRef(false);
  useEffect(() => {
    if (quiet || daily || recorded.current) return;
    const key =
      game.key === "sudoku"
        ? result.metric?.title.startsWith("9")
          ? "sudoku9"
          : "sudoku6"
        : game.key;
    if (!isResultGame(key) || !/^\d{4}-\d{2}-\d{2}$/.test(flow.date)) return;
    recorded.current = true;
    void sendExtraResults([
      {
        game: key,
        date: flow.date,
        solved: result.solved,
        durationMs: Math.min(MAX_DURATION_MS, Math.max(0, Math.round(result.totalMs))),
        hintsUsed: result.hintsUsed,
        mistakes: result.mistakes,
        ...(result.progress === undefined ? {} : { progress: result.progress }),
      },
    ]);
  }, [quiet, daily, game.key, flow.date, result]);

  // Anketa je drugi zaslon (slide 2) — pokaže se šele ob "Nadaljuj".
  const surveyDue =
    !quiet && daily && result.solved && !result.practice && !!surveyPlan(game.key, flow.date);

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

  const shareText = daily
    ? buildShareText(flow.date, plays)
    : `Top5ob5 · ${game.name}\n${formatDuration(solveMs)}` +
      (result.hideHintFacts
        ? ""
        : result.hintsUsed === 0
          ? " · brez namigov"
          : ` · namigov: ${result.hintsUsed}`) +
      (result.shareLine ? `\n${result.shareLine}` : "") +
      (meta.hideScore ? "" : `\n${score} točk`);

  function goNext() {
    if (adventPlay) {
      clearAdventPlay();
      navigate({ href: `/advent?celebrate=${adventPlay.d}${result.solved ? "" : "&miss=1"}` });
      return;
    }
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

  const presentation = adaptResult(game.key, result);
  const nextLabel = adventPlay
    ? "Nazaj k smrečici →"
    : next
      ? `Nadaljuj: ${next.name} →`
      : archive
        ? "Nazaj v arhiv →"
        : allDone
          ? "Poglej današnji dan →"
          : "Nazaj domov →";

  const pct = typeof result.percentileFaster === "number" ? result.percentileFaster : null;

  return (
    <div
      className={`${game.key !== "odmev" ? "game-presentation" : ""} fixed inset-0 z-50 flex items-stretch justify-center bg-dim md:items-start md:p-6 lg:pt-10 animate-fade-in`}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-y-auto bg-background md:mt-[66px] md:h-auto md:max-h-[calc(100dvh-8rem)] md:max-w-[520px] md:rounded-[18px] md:border md:border-border lg:mt-0">
        {slide === 1 ? (
          <>
            <section
              className="relative flex flex-col items-center px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-center"
              style={{ backgroundColor: `var(--${game.color}-soft)` }}
            >
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Zapri rezultat"
                className="absolute right-3 top-[max(.75rem,env(safe-area-inset-top))] rounded-full text-xl"
              >
                ×
              </Button>
              <div className="flex justify-center">
                {meta.icon ?? (
                  <GameIcon game={game.key as GameKey} size={64} className="text-foreground" />
                )}
              </div>
              <h2
                className="mt-3 font-serif text-[32px] font-black leading-none animate-fade-in"
                style={{ animationDelay: "0.12s", animationFillMode: "both" }}
              >
                {presentation.title}
              </h2>
              <p className="mt-2 font-serif text-[17px]">{presentation.subtitle}</p>
            </section>

            <section className="flex flex-1 flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[18px] md:px-[30px]">
              <div
                className={`grid ${meta.hideScore && meta.hideStreak ? "grid-cols-2" : meta.hideScore || meta.hideStreak ? "grid-cols-3" : "grid-cols-4"} items-start gap-2 py-3`}
              >
                {!meta.hideScore && (
                  <Stat
                    label="točke"
                    target={score}
                    format={(v) => String(Math.round(v))}
                    delay={250}
                  />
                )}
                <Stat
                  label={presentation.secondLabel}
                  target={presentation.secondValue ? 0 : solveMs}
                  format={(v) => presentation.secondValue ?? formatDuration(v)}
                  delay={420}
                />
                <Stat
                  label={presentation.thirdLabel}
                  target={Number.parseFloat(presentation.thirdValue) || 0}
                  format={() => presentation.thirdValue}
                  delay={590}
                />
                {!meta.hideStreak && (
                  <div
                    className="min-w-0 text-center animate-fade-in"
                    style={{ animationDelay: "720ms", animationFillMode: "both" }}
                  >
                    <div className="font-serif text-[clamp(1.45rem,6vw,2rem)] font-black leading-none tabular-nums">
                      {streak ?? "—"}
                    </div>
                    <div className="mt-1.5 text-[10px] font-bold uppercase text-muted-foreground">
                      dni v nizu
                    </div>
                  </div>
                )}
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

              <Button
                size="xl"
                className={`mt-5 w-full ${game.key !== "odmev" ? ACTION_BTN : ""}`}
                onClick={() => setShareOpen(true)}
              >
                Deli rezultat
              </Button>

              {daily && (
                <div className="mt-5 border-t border-border pt-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <span className="text-sm font-bold">Današnjih pet</span>
                    <span className="text-sm font-bold tabular-nums">
                      {solvedCount}/{DAILY_GAME_ORDER.length}
                    </span>
                  </div>
                  <BrandBars
                    variant="progress"
                    solved={[...solvedKeys] as never}
                    size="result"
                    className="mt-2"
                  />
                </div>
              )}

              <div className="mt-4">
                {next && !adventPlay ? (
                  <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-border p-3">
                    <div
                      className="grid size-12 place-items-center rounded-[10px]"
                      style={{ backgroundColor: `var(--${next.color}-soft)` }}
                    >
                      <GameIcon game={next.key} size={34} className="text-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="eyebrow text-muted-foreground">Naslednja</p>
                      <p className="truncate text-[17px] font-bold">{next.name}</p>
                    </div>
                    <Button size="sm" onClick={primaryAction}>
                      Igraj
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="lg"
                    variant="outline"
                    className={`w-full ${game.key !== "odmev" ? ACTION_BTN_OUTLINE : ""}`}
                    onClick={primaryAction}
                  >
                    {nextLabel}
                  </Button>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-3">
                {daily || meta.canViewSolution ? (
                  <Button
                    variant="link"
                    onClick={() => {
                      flow.viewSolution();
                      onClose();
                    }}
                    className="h-auto p-0 text-xs text-muted-foreground"
                  >
                    Poglej rešitev
                  </Button>
                ) : (
                  <span />
                )}
                <ReportIssueLink game={game} date={flow.date} />
              </div>
            </section>
            {shareOpen && (
              <ShareSheet
                gameName={game.name}
                number={puzzleNumberForSurvey}
                score={meta.hideScore ? undefined : score}
                totalMs={solveMs}
                color={game.color}
                text={shareText}
                onClose={() => setShareOpen(false)}
              />
            )}
          </>
        ) : (
          <>
            <div className="flex flex-1 flex-col justify-center p-6">
              <PuzzleSurvey
                game={game}
                date={flow.date}
                puzzleNumber={puzzleNumberForSurvey}
                big
                onFinished={() => {}}
              />
            </div>
            <div className="p-6 pt-0">
              <Button
                size="xl"
                onClick={goNext}
                className={`w-full ${game.key !== "odmev" ? ACTION_BTN : ""}`}
              >
                {nextLabel}
              </Button>
            </div>
          </>
        )}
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
