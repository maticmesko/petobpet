import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GameFrame } from "@/components/GameFrame";
import { GameHeader } from "@/components/GameHeader";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { GameWelcome } from "@/components/GameWelcome";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";
import { AccessGate } from "@/components/billing/AccessGate";
import { useCompletion } from "@/components/completion/GameCompletion";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { GameLoading } from "@/components/GameLoading";
import { Button } from "@/components/ui/button";
import { EXTRA_GAMES, isEditorial, type ExtraKey } from "@/lib/extra/games";
import { getExtraPuzzle } from "@/lib/extra/puzzles.functions";
import { extraScore } from "@/lib/extra/results";
import { GameFlowProvider } from "@/lib/game-flow";
import { usePuzzleTitle } from "@/lib/game-presentation";
import { dayFromUrl } from "@/lib/shelves";
import { getPuzzleDate } from "@/lib/time";

/** Shranjena igra. `start` se ob vrnitvi zamakne, da čas teče samo med igranjem. */
export interface ExtraSaved<S> {
  st: S;
  hints: number;
  start: number;
  ms: number;
  end?: number;
  solved?: boolean;
  progress?: number;
}

export interface ExtraApi<P, S> {
  puzzle: P;
  st: S;
  date: string;
  hints: number;
  done: boolean;
  /** Reševanje je končano in igralec gleda ploščo. */
  solved: boolean;
  set: (st: S, opts?: { hint?: boolean }) => void;
  /** `progress` (0–1) je delež opravljenega pri igrah, kjer štejejo tudi delni rezultati. */
  finish: (st: S, opts?: { solved?: boolean; hint?: boolean; progress?: number }) => void;
  restart: () => void;
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const searchDate = (s: Record<string, unknown>): { d?: string } => ({
  d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined,
});

/** Skupni del nastavitev poti: datum iz naslova in meta podatki. */
export function extraRouteOptions(key: ExtraKey, description: string) {
  const name = EXTRA_GAMES[key].name;
  return {
    validateSearch: searchDate,
    head: () => ({
      meta: [
        { title: `${name} — Top5ob5` },
        { name: "description", content: description },
        { property: "og:title", content: `${name} — Top5ob5` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    }),
  };
}

interface Props<P, S> {
  game: ExtraKey;
  /** Samodejne igre uganko izračunajo iz datuma, uredniške jo dobijo s strežnika. */
  generate?: (date: string) => P;
  initial: (puzzle: P) => S;
  isValid: (st: S, puzzle: P) => boolean;
  fact: (puzzle: P | null) => string;
  /** Naslov uganke nad ploščo; null ga skrije. */
  heading?: (puzzle: P) => string | null;
  result: (saved: ExtraSaved<S>, puzzle: P) => Partial<ResultInfo>;
  maxWidth?: number;
  children: (api: ExtraApi<P, S>) => ReactNode;
}

export function ExtraGamePage<P, S>(props: Props<P, S>) {
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => setDate(dayFromUrl()), []);
  if (!date)
    return (
      <main className="min-h-[100dvh]" style={{ backgroundColor: `var(--${props.game}-soft)` }} />
    );
  return (
    <AccessGate game={props.game} date={date}>
      <Loaded key={date} {...props} date={date} />
    </AccessGate>
  );
}

function Loaded<P, S>({ date, ...props }: Props<P, S> & { date: string }) {
  const { game: key, generate } = props;
  const game = EXTRA_GAMES[key];
  const remote = useQuery({
    queryKey: ["extra-puzzle", key, date],
    queryFn: () => getExtraPuzzle({ data: { game: key as "nit", date } }),
    enabled: isEditorial(key),
    staleTime: Infinity,
  });
  const puzzle = useMemo<P | null>(
    () => (generate ? generate(date) : ((remote.data?.content as P | undefined) ?? null)),
    [generate, date, remote.data],
  );
  if (!generate && remote.isLoading)
    return (
      <GameLoading
        name={game.name}
        shortHow={game.shortHow ?? game.meta}
        color={game.color}
        icon={<ExtraIcon game={key} size={96} />}
      />
    );
  if (!puzzle) {
    return (
      <main
        className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center"
        style={{ backgroundColor: `var(--${key}-soft)` }}
      >
        <ExtraIcon game={key} size={96} />
        <h1 className="font-serif text-[36px] font-black leading-none">{game.name}</h1>
        <p className="max-w-[300px] font-serif text-lg leading-snug">
          {remote.isError
            ? "Uganke ni bilo mogoče naložiti. Poskusi znova."
            : "Za ta dan uganka ni izšla."}
        </p>
        {remote.isError ? (
          <Button size="xl" onClick={() => remote.refetch()}>
            Poskusi znova
          </Button>
        ) : (
          <Button asChild size="xl">
            <Link to="/">Na današnje uganke</Link>
          </Button>
        )}
      </main>
    );
  }
  return <Session {...props} date={date} puzzle={puzzle} />;
}

function Session<P, S>({
  game: key,
  puzzle,
  date,
  initial,
  isValid,
  fact,
  heading,
  result,
  maxWidth = 560,
  children,
}: Props<P, S> & { date: string; puzzle: P }) {
  const game = EXTRA_GAMES[key];
  const storageKey = `t5:${key}:${date}`;
  const autoTitle = usePuzzleTitle(key, date);
  const title = heading ? heading(puzzle) : autoTitle;
  const [saved, setSaved] = useState<ExtraSaved<S> | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [savedComplete, setSavedComplete] = useState(false);
  const [, tick] = useState(0);
  const meta = {
    key,
    name: game.name,
    color: game.color,
    daily: false,
    hideStreak: true,
    canViewSolution: true,
    icon: <ExtraIcon game={key} size={64} />,
  };
  const completion = useCompletion(meta);
  const latest = useRef<ExtraSaved<S> | null>(null);
  latest.current = saved;
  const done = saved?.end !== undefined;

  const write = useCallback(
    (s: ExtraSaved<S>) => {
      latest.current = s;
      setSaved(s);
      try {
        localStorage.setItem(storageKey, JSON.stringify(s));
      } catch {
        /* shranjevanje ni obvezno */
      }
    },
    [storageKey],
  );

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(storageKey) ?? "null") as ExtraSaved<S> | null;
      if (!s || !Number.isFinite(s.start) || !s.st || !isValid(s.st, puzzle)) return;
      if (s.end !== undefined) {
        setSaved(s);
        setPlaying(true);
        setSavedComplete(true);
      } else setSaved({ ...s, start: Date.now() - (s.ms || 0) });
    } catch {
      /* pokvarjen zapis: začni znova */
    }
    // Samo ob prvem prikazu te uganke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Čas teče samo, ko je igra odprta in vidna.
  useEffect(() => {
    if (!playing || done) return;
    let hiddenAt = 0;
    const store = () => {
      const s = latest.current;
      if (!s || s.end !== undefined) return;
      const next = { ...s, ms: Date.now() - s.start };
      latest.current = next;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ni obvezno */
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        store();
      } else if (hiddenAt && latest.current) {
        const s = latest.current;
        setSaved({ ...s, start: s.start + Date.now() - hiddenAt });
        hiddenAt = 0;
      }
    };
    const t = setInterval(() => {
      if (!document.hidden) tick((n) => n + 1);
    }, 1000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!document.hidden) store();
    };
  }, [playing, done, storageKey]);

  const fresh = (): ExtraSaved<S> => ({ st: initial(puzzle), hints: 0, start: Date.now(), ms: 0 });
  function play() {
    if (!saved) write(fresh());
    else setSaved({ ...saved, start: Date.now() - saved.ms });
    setPlaying(true);
  }
  const toResult = (s: ExtraSaved<S>): ResultInfo => {
    const solved = s.solved !== false;
    const totalMs = (s.end ?? s.start) - s.start,
      own = result(s, puzzle);
    const score = extraScore({
      game: key,
      solved,
      durationMs: totalMs,
      hintsUsed: s.hints,
      progress: s.progress,
    });
    return {
      solved,
      gaveUp: !solved,
      totalMs,
      hintsUsed: s.hints,
      mistakes: 0,
      progress: s.progress,
      score,
      ...own,
    };
  };
  const step = (st: S, opts?: { hint?: boolean }): ExtraSaved<S> | null => {
    const s = latest.current;
    if (!s || s.end !== undefined) return null;
    return { ...s, st, hints: s.hints + (opts?.hint ? 1 : 0), ms: Date.now() - s.start };
  };

  const rules = showRules && (
    <GameRulesSheet
      game={game}
      icon={<ExtraIcon game={key} size={40} />}
      rules={game.rules}
      startLabel={playing ? "Razumem" : "Igraj"}
      onClose={() => setShowRules(false)}
      onConfirm={() => {
        setShowRules(false);
        if (!playing) play();
      }}
    />
  );
  const archiveDate = date < getPuzzleDate() ? date : null;
  if (!playing || !saved)
    return (
      <>
        <GameWelcome
          game={game}
          date={date}
          archiveDate={archiveDate}
          fact={fact(puzzle)}
          icon={<ExtraIcon game={key} size={96} />}
          onPlay={play}
          onRules={() => setShowRules(true)}
        />
        {rules}
      </>
    );

  const api: ExtraApi<P, S> = {
    puzzle,
    st: saved.st,
    date,
    hints: saved.hints,
    done,
    solved: done && saved.solved !== false,
    set: (st, opts) => {
      const s = step(st, opts);
      if (s) write(s);
    },
    finish: (st, opts) => {
      const s = step(st, opts);
      if (!s) return;
      const end: ExtraSaved<S> = {
        ...s,
        end: Date.now(),
        solved: opts?.solved !== false,
        ...(opts?.progress !== undefined ? { progress: opts.progress } : {}),
      };
      write(end);
      completion.finish(toResult(end));
    },
    restart: () => {
      if (!done) write(fresh());
    },
  };
  return (
    <GameFlowProvider value={{ date, plays: {}, viewSolution: () => setViewing(true) }}>
      <GameFrame
        accent={key}
        header={
          <GameHeader
            name={game.name}
            icon={<ExtraIcon game={key} size={22} />}
            timer={fmt((saved.end ?? Date.now()) - saved.start)}
            onRules={() => setShowRules(true)}
            archiveDate={archiveDate}
          />
        }
      >
        <div
          className="mx-auto flex min-h-full w-full flex-col gap-3 px-5 md:px-8 [&>.sticky]:mt-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"
          style={{ maxWidth }}
        >
          {title && <p className="game-puzzle-title">{title}</p>}
          {children(api)}
          {done && (
            <div className="pt-1 text-center">
              <Button
                variant="outline"
                onClick={() => {
                  setViewing(false);
                  setSavedComplete(true);
                }}
              >
                Poglej rezultat
              </Button>
            </div>
          )}
        </div>
        {rules}
      </GameFrame>
      {completion.node}
      {savedComplete && !viewing && (
        <ResultModal meta={meta} quiet result={toResult(saved)} onClose={() => setViewing(true)} />
      )}
    </GameFlowProvider>
  );
}
