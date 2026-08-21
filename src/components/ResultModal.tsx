import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { GameKey } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { DAILY_GAME_ORDER, isDailyGame, nextDailyGame } from "@/lib/game-config";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";
import { formatPuzzleNumber } from "@/lib/puzzle-number";
import { useGameFlow, type DayPlay } from "@/lib/game-flow";
import { buildShareText, shareResult } from "@/lib/share";
import { computeScore, pluralizePoints } from "@/lib/scoring";
import { StreakLine } from "@/components/StreakLine";
import { PuzzleSurvey } from "@/components/PuzzleSurvey";
import { surveyPlan } from "@/lib/analytics/survey";
import { FeedbackForm } from "@/components/FeedbackForm";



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

  // Današnje stanje z upoštevanjem pravkar zaključene igre.
  const plays = useMemo(() => {
    const merged: Partial<Record<string, DayPlay>> = { ...flow.plays };
    if (!result.practice && daily) {
      merged[game.key] = {
        solved: result.solved,
        gaveUp: result.gaveUp,
        totalMs: result.totalMs,
        hintsUsed: result.hintsUsed,
      };
    }
    return merged as GameFlowPlays;
  }, [flow.plays, game.key, result, daily]);

  const solvedKeys = useMemo(
    () => new Set(DAILY_GAME_ORDER.filter((k) => plays[k]?.solved)),
    [plays],
  );
  const solvedCount = solvedKeys.size;
  const allDone = daily && solvedCount === DAILY_GAME_ORDER.length;
  const next = daily ? nextDailyGame(game.key, solvedKeys) : null;

  const score = useMemo(
    () =>
      computeScore({
        solved: result.solved,
        gaveUp: result.gaveUp,
        durationMs: Math.max(0, result.totalMs - result.hintsUsed * 30_000),
        hintsUsed: result.hintsUsed,
      }),
    [result],
  );

  const facts = useMemo(
    () => buildFacts(result, `${flow.date}:${game.key}`, game.key),
    [result, flow.date, game.key],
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

  // Anketa se pokaže v rezultatu — zaključna animacija dneva jo ne sme prekiniti.
  const [surveyPending, setSurveyPending] = useState(false);
  useEffect(() => {
    if (quiet) return;
    if (!(result.solved && !result.practice)) return;
    setSurveyPending(!!surveyPlan(game.key, flow.date));
  }, [result.solved, result.practice, game.key, flow.date, quiet]);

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
    if (surveyPending) return;
    const t = setTimeout(() => {
      navigate({ to: "/", state: { celebrateDailyComplete: true } as never });
    }, 850);
    return () => clearTimeout(t);
  }, [allDone, result.solved, result.practice, flow.date, navigate, surveyPending, quiet]);


  async function doShare() {
    const text = daily
      ? buildShareText(flow.date, plays)
      : `Top5ob5 · ${game.name}\n${formatDuration(Math.max(0, result.totalMs - result.hintsUsed * 30_000))}` +
        (result.hintsUsed === 0 ? " · brez namigov" : ` · ${result.hintsUsed} namigov`) +
        `\n${pluralizePoints(score)}`;
    const res = await shareResult(text);
    if (res === "copied") setShareMsg("Kopirano v odložišče");
    else if (res === "failed") setShareMsg("Deljenje ni uspelo");
    if (res !== "shared") setTimeout(() => setShareMsg(null), 2500);
  }

  function goNext() {
    if (next) navigate({ to: "/igra/$game", params: { game: next.key } });
    else navigate({ to: "/" });
  }

  const title = result.solved ? "Rešeno" : result.gaveUp ? "Rešitev razkrita" : "Zaključeno";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 animate-fade-in">
      <div className="w-full max-w-md sm:max-w-lg rounded-[var(--r-card)] border-2 border-foreground shadow-none bg-background p-6 animate-scale-in relative">
        <div className="text-center border-t border-b border-foreground py-4">
          <div className="flex justify-center animate-[popIn_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
            {meta.icon ?? (
              <GameIcon game={game.key as GameKey} size={64} className="text-foreground" />
            )}
          </div>

          <h2
            className="mt-3 font-serif text-4xl font-black tracking-tight leading-[0.95] animate-fade-in"
            style={{ animationDelay: "0.15s", animationFillMode: "both" }}
          >
            {title}
          </h2>
          <div
            className="mt-2 eyebrow text-muted-foreground animate-fade-in"
            style={{ animationDelay: "0.25s", animationFillMode: "both" }}
          >
            {game.name}
            <PuzzleNumberSuffix />
          </div>
          <div className="mt-3 font-serif text-3xl font-bold tabular-nums leading-none">
            {pluralizePoints(score)}
          </div>

          {result.solved &&
            !result.practice &&
            (result.solvedCount ?? 0) >= 10 &&
            typeof result.percentileFaster === "number" &&
            result.percentileFaster > 40 && (
              <div
                className="mt-3 inline-flex items-center gap-2 border-[1.5px] border-foreground px-3 py-1.5 animate-fade-in"
                style={{ animationDelay: "0.35s", animationFillMode: "both" }}
              >
                <span aria-hidden>⚡</span>
                <span className="text-[13px] font-bold">
                  Hitrejši od <span className="tabular-nums">{result.percentileFaster} %</span> igralcev
                </span>
              </div>
            )}

          <StreakLine className="mt-2" />


          {result.practice && (
            <div className="mt-2 eyebrow text-muted-foreground normal-case">
              Igra za vajo — rezultat ni shranjen.
            </div>
          )}
        </div>

        {isDailyGame(game.key) && (
          <div
            className="mt-4 flex flex-col items-center gap-2 animate-fade-in"
            style={{ animationDelay: "0.3s", animationFillMode: "both" }}
          >
            <BrandBars variant="progress" solved={[...solvedKeys] as never} size="md" />
            <div className="eyebrow text-muted-foreground tabular-nums">
              {solvedCount} / {DAILY_GAME_ORDER.length} danes
            </div>
          </div>
        )}

        {facts.length > 0 && (
          <ul className="mt-6 divide-y divide-border border-t border-b border-border">
            {facts.map((f, i) => (
              <li
                key={i}
                className="flex items-baseline gap-4 py-3 animate-fade-in"
                style={{ animationDelay: `${0.4 + i * 0.08}s`, animationFillMode: "both" }}
              >
                <span className="eyebrow tabular-nums text-muted-foreground w-6 shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1 leading-snug">
                  <div className="font-serif text-base font-bold leading-tight">{f.title}</div>
                  {f.body && (
                    <div className="mt-1 eyebrow text-muted-foreground normal-case">{f.body}</div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {daily && result.solved && !result.practice && !quiet && (
          <PuzzleSurvey
            game={game}
            date={flow.date}
            puzzleNumber={puzzleNumberForSurvey}
            onFinished={() => setSurveyPending(false)}
          />

        )}

        <div className="mt-6 space-y-3">
          <button
            onClick={goNext}
            className="w-full border-2 border-foreground bg-foreground text-background py-3 eyebrow"
          >
            {allDone
              ? "Poglej današnji dan →"
              : next
                ? `Nadaljuj: ${next.name} →`
                : "Nazaj domov →"}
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

interface Fact {
  icon: ReactNode;
  title: string;
  body?: string;
}

/** Determinističen "naključni" vrstni red, da se dejstva ne premikajo ob vsakem renderju. */
function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), h | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function metricBody(r: ResultInfo, key: string): string | undefined {
  const n = r.mistakes ?? 0;
  if (key === "povezave") return `${n} ${n === 1 ? "napačna potrditev" : "napačnih potrditev"}`;
  if (key === "casovnica") return `${n} ${n === 1 ? "preverjanje" : "preverjanj"}`;
  if (key === "planinka") return `${n} ${n === 1 ? "napačen korak" : "napačnih korakov"}`;
  return undefined;
}

/** Ali je bila igra rešena v nočnih urah (po 22.00 ali pred 5.00). */
function isNightOwl(): boolean {
  const h = new Date().getHours();
  return h >= 22 || h < 5;
}

function buildFacts(r: ResultInfo, seed: string, key: string): Fact[] {
  const pinned: Fact[] = [];
  const pool: Fact[] = [];

  // Vsebinska dejstva iz uganke imajo vedno prednost.
  if (r.extraFacts) pinned.push(...r.extraFacts);

  if (!r.solved) {
    if (r.hintsUsed > 0) {
      pinned.push({
        icon: "💡",
        title: `${r.hintsUsed} ${r.hintsUsed === 1 ? "namig" : "namigov"}`,
        body: "Jutri nova priložnost.",
      });
    }
    return pinned.slice(0, 4);
  }

  if (r.metric) {
    pinned.push({ icon: "◆", title: r.metric.title, body: r.metric.body });
  } else {
    pinned.push({
      icon: "⏱️",
      title: `Čas: ${formatDuration(r.totalMs)}`,
      body: metricBody(r, key),
    });
  }

  const enough = (r.solvedCount ?? 0) >= 10;

  if (r.earlyBird) {
    pool.push({
      icon: "🐦",
      title: "Zgodnja ptica",
      body: "Med prvimi, ki so danes rešili to uganko.",
    });
  }
  if (isNightOwl()) {
    pool.push({
      icon: "🦉",
      title: "Nočna ptica",
      body: "Rešeno takrat, ko večina že spi.",
    });
  }
  // Percentil pokažemo le, kadar je res pohvala (nad 40 %).
  if (enough && typeof r.percentileFaster === "number" && r.percentileFaster > 40) {
    pool.push({
      icon: "⚡",
      title: `Rešil/a si hitreje od ${r.percentileFaster} % igralcev`,
      body: r.slowerCount ? `Prehitel/a si ${r.slowerCount} rešitev.` : undefined,
    });
  }
  if (r.usedNoHints && !r.hideHintFacts) {
    pool.push({
      icon: "🧠",
      title: "Brez namigov",
      body:
        enough && typeof r.noHintsPct === "number" && r.noHintsPct > 0 && r.noHintsPct < 100
          ? `Le ${r.noHintsPct} % igralcev je rešilo brez pomoči.`
          : "Rešeno povsem samostojno.",
    });
  }
  if (!r.hideTimeFacts && r.totalMs < 90_000) {
    pool.push({ icon: "🔥", title: "Pod minuto in pol", body: "Hitra roka, jasna glava." });
  }
  if (r.hintsUsed > 0 && !r.hideHintFacts) {
    pool.push({
      icon: "🎯",
      title: "Namige si izkoristil/a pametno",
      body: "Pomoč sprejeta, uganka rešena.",
    });
  }

  // Vedno imamo dovolj pozitivnih dejstev za štiri vrstice.
  const fallback: Fact[] = [
    { icon: "✅", title: "Uganka premagana", body: "Brez razkritja rešitve." },
    { icon: "💪", title: "Vztrajnost se obrestuje", body: "Rešeno do konca, brez predaje." },
    { icon: "📚", title: "Še ena v zbirki", body: "Nova uganka te čaka ob 5.00." },
    { icon: "✨", title: "Možgani ogreti", body: "Odlična vaja za današnji dan." },
  ];

  const facts = [...pinned, ...seededShuffle(pool, seed)];
  for (const f of seededShuffle(fallback, seed)) {
    if (facts.length >= 4) break;
    facts.push(f);
  }
  return facts.slice(0, 4);
}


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




function PuzzleNumberSuffix() {
  const n = useCurrentPuzzleNumber();
  if (!n) return null;
  return <span className="tabular-nums"> · {formatPuzzleNumber(n)}</span>;
}
