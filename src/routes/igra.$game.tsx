import { NotFoundPage } from "@/components/NotFoundPage";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  getDailyBundle,
  startPlay,
  submitPlay,
  ensurePlayer,
  finalizeDay,
  getPlayResult,
} from "@/lib/games.functions";
import { submitGroupScore } from "@/lib/druzbe.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate } from "@/lib/time";
import { getGame, type GameKey } from "@/lib/game-config";
import { PovezaveGame } from "@/games/PovezaveGame";
import { CasovnicaGame } from "@/games/CasovnicaGame";
import { VijugaGame } from "@/games/VijugaGame";
import { FluxGame } from "@/games/FluxGame";
import { PlaninkaGame } from "@/games/PlaninkaGame";
import { OdmevGame } from "@/games/OdmevGame";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { GameShellStatic } from "@/components/GameShellStatic";
import { getDisabledGames } from "@/lib/availability.functions";

import { DailyNoteGate } from "@/components/DailyNoteGate";
import { PuzzleNumberProvider } from "@/lib/puzzle-number-context";
import { GameProgressProvider, pruneOldProgress } from "@/lib/game-progress";
import { markArchiveDone, markArchiveStarted } from "@/lib/archive-progress";

import { GameFlowProvider, type DayPlay } from "@/lib/game-flow";
import { SolutionViewProvider } from "@/lib/solution-view";
import { DAILY_GAME_ORDER, isDailyGame, type GameKey as DailyKey } from "@/lib/game-config";
import { supabase } from "@/integrations/supabase/client";
import { unlockCelebrationAudio } from "@/lib/celebrationAudio";
import { AccessGate } from "@/components/billing/AccessGate";
import { useGameTracking } from "@/lib/analytics/hooks";
import { fbCustom } from "@/lib/pixel";
import { GameTrackingValueProvider } from "@/lib/analytics/game-context";

export const Route = createFileRoute("/igra/$game")({
  validateSearch: (search: Record<string, unknown>): { d?: string } => ({
    d: typeof search.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search.d) ? search.d : undefined,
  }),
  head: ({ params }) => {
    const g = getGame(params.game);
    return {
      meta: [
        { title: g ? `${g.name} — Top5ob5` : "Uganka — Top5ob5" },
        {
          name: "description",
          content: g
            ? `${g.name}: ${g.tagline} Nova uganka vsak dan ob 5.00 zjutraj na Top5ob5.`
            : "Dnevna miselna uganka na Top5ob5 — nova vsak dan ob 5.00 zjutraj.",
        },
        { property: "og:title", content: g ? `${g.name} — Top5ob5` : "Uganka — Top5ob5" },
        {
          property: "og:description",
          content: g
            ? `${g.name}: ${g.tagline} Nova uganka vsak dan ob 5.00 zjutraj.`
            : "Dnevna miselna uganka na Top5ob5.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `https://5ob5.si/igra/${params.game}` },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: `https://5ob5.si/igra/${params.game}` }],
    };
  },
  component: GatedGamePage,
  notFoundComponent: () => (
    <NotFoundPage
      eyebrow="Napaka 404"
      title="Te igre ni."
      text="Morda je naslov napačen. Vse igre so na naslovnici."
    />
  ),
});

function GatedGamePage() {
  const { game } = Route.useParams();
  return (
    <AccessGate game={game} date={Route.useSearch().d ?? getPuzzleDate()}>
      <GamePage />
    </AccessGate>
  );
}

function GamePage() {
  const { game: gameKey } = Route.useParams();
  const game = getGame(gameKey);
  if (!game) throw notFound();

  const [playerId, setPlayerId] = useState("");
  const search = Route.useSearch();
  const today = getPuzzleDate();
  /** Uganka iz arhiva: pretekli dan, igra se za vajo. */
  const archiveDate = search.d && search.d < today ? search.d : null;
  const date = archiveDate ?? today;
  const qc = useQueryClient();

  useEffect(() => {
    pruneOldProgress(today);
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    if (archiveDate) markArchiveStarted(archiveDate, gameKey);
    const ready = ensurePlayer({ data: { playerId: rec.id } });
    if (archiveDate) {
      ready.catch(() => {});
      return;
    }
    ready
      .then(() => startPlay({ data: { playerId: rec.id, date, game: gameKey } }))
      .catch(() => {});
  }, [gameKey, date, today, archiveDate]);

  const availability = useQuery({
    queryKey: ["disabled-games", date],
    queryFn: () => getDisabledGames({ data: { date } }),
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const gameDisabled = (availability.data?.disabled ?? []).includes(gameKey as never);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
  });

  // Svež rezultat že zaključene uganke (za ponovni prikaz zaključne kartice).
  const playResult = useQuery({
    queryKey: ["play-result", date, gameKey, playerId],
    queryFn: () => getPlayResult({ data: { playerId, date, game: gameKey } }),
    enabled: !!playerId && !archiveDate,
  });

  const navigate = useNavigate();
  const [viewing, setViewing] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const alreadyDoneRef = useRef(false);
  // Uganka je bila zaključena v tej seji — zaključni zaslon vodi igra sama.
  const finishedHereRef = useRef(false);
  const goingToSolution = useRef(false);

  /* --- analitika: identifikatorji trenutne uganke --- */
  const bundleData = bundle.data as
    (Record<string, unknown> & { numbers?: Record<string, number> }) | undefined;
  const puzzleNumber = bundleData?.numbers?.[gameKey] ?? null;
  const puzzleId = (() => {
    const pick = (v: unknown) =>
      v && typeof v === "object" && "id" in (v as Record<string, unknown>)
        ? String((v as { id: unknown }).id)
        : null;
    switch (gameKey) {
      case "vijuga":
        return pick(bundleData?.["wend"]);
      case "planinka":
        return pick(bundleData?.["zip"]);
      case "flux":
        return pick(bundleData?.["flux"]);
      case "odmev":
        return `odmev:${date}`;
      default:
        return `${gameKey}:${date}`;
    }
  })();

  const tracker = useGameTracking({
    gameKey,
    editionDate: date,
    puzzleId,
    puzzleNumber,
    isReplay: viewing,
  });

  async function handleSubmit(input: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }): Promise<ResultInfo> {
    // Odklep zvoka mora teči sinhrono v uporabnikovem kliku (iOS Safari).
    if (input.solved) unlockCelebrationAudio();
    const wasDone = alreadyDoneRef.current;
    finishedHereRef.current = true;
    const durationMs = input.durationMs;
    const penaltyMs = input.hintsUsed * 30_000;
    tracker.trackComplete({
      solved: input.solved,
      gave_up: input.gaveUp,
      mistakes: input.mistakes,
      hints_used: input.hintsUsed,
      reported_duration_ms: durationMs,
      penalty_ms: penaltyMs,
    });
    if (archiveDate || viewing || wasDone) {
      if (archiveDate && input.solved) markArchiveDone(archiveDate, gameKey);
      return {
        solved: input.solved,
        gaveUp: input.gaveUp,
        totalMs: durationMs + penaltyMs,
        hintsUsed: input.hintsUsed,
        mistakes: input.mistakes,
        percentileFaster: undefined,
        solvedCount: 0,
        earlyBird: false,
        practice: true,
      };
    }
    const res = await submitPlay({
      data: {
        playerId,
        date,
        game: gameKey,
        solved: input.solved,
        mistakes: input.mistakes,
        hintsUsed: input.hintsUsed,
        durationMs,
        penaltyMs,
        gaveUp: input.gaveUp,
      },
    });
    // Meta Pixel: zaključek današnje uganke (in morda vseh petih).
    if (input.solved && !res.locked) {
      fbCustom("GameComplete", { game: gameKey, hints: input.hintsUsed });
      const solvedKeys = new Set<string>([gameKey]);
      for (const p of bundle.data?.plays ?? []) {
        if (p.solved && (DAILY_GAME_ORDER as readonly string[]).includes(p.game)) {
          solvedKeys.add(p.game);
        }
      }
      if (
        (DAILY_GAME_ORDER as readonly string[]).every((k) => solvedKeys.has(k)) &&
        typeof localStorage !== "undefined" &&
        localStorage.getItem(`t5.pixel.all5.${date}`) !== "1"
      ) {
        localStorage.setItem(`t5.pixel.all5.${date}`, "1");
        fbCustom("AllFiveComplete", { date });
      }
    }
    // Try finalize (updates streak if all 5 solved)
    finalizeDay({ data: { playerId, date } }).catch(() => {});
    // Also record to Družbe leaderboard if the player is signed in.
    if (!res.locked) {
      supabase.auth
        .getSession()
        .then(({ data: s }) => {
          if (!s.session) return;
          submitGroupScore({
            data: {
              date,
              game: gameKey,
              solved: input.solved,
              gaveUp: input.gaveUp,
              mistakes: input.mistakes,
              hintsUsed: input.hintsUsed,
              durationMs,
              penaltyMs,
            },
          }).catch(() => {});
        })
        .catch(() => {});
    }
    qc.invalidateQueries({ queryKey: ["daily", date] });
    qc.invalidateQueries({ queryKey: ["day-stats", date] });
    qc.invalidateQueries({ queryKey: ["streak", playerId] });
    qc.invalidateQueries({ queryKey: ["group-dash"] });
    return {
      solved: input.solved,
      gaveUp: input.gaveUp,
      totalMs: res.totalMs,
      hintsUsed: input.hintsUsed,
      mistakes: input.mistakes,
      percentileFaster: res.percentileFaster,
      slowerCount: res.slowerCount,
      rank: res.rank,
      fastestMs: res.fastestMs,
      medianMs: res.medianMs,
      avgMs: res.avgMs,
      noHintsPct: res.noHintsPct,
      totalAttempts: res.totalAttempts,
      solvedCount: res.solvedCount,
      earlyBird: res.earlyBird,
      usedNoHints: res.usedNoHints,
      practice: res.locked || undefined,
    };
  }

  const [started, setStarted] = useState(false);
  const [welcomeRulesOpen, setWelcomeRulesOpen] = useState(false);

  // Ogled uganke zabeležimo takoj, začetek pa ob zagonu igre.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (!bundle.data || viewedRef.current) return;
    viewedRef.current = true;
    tracker.trackView();
  }, [bundle.data, tracker]);
  useEffect(() => {
    if (started) tracker.trackStart({ replay: viewing });
  }, [started, viewing, tracker]);
  // Meta Pixel: samo današnja izdaja, prvič v tej seji igre.
  const pixelStarted = useRef(false);
  useEffect(() => {
    if (!started || pixelStarted.current) return;
    if (archiveDate || viewing || alreadyDoneRef.current) return;
    pixelStarted.current = true;
    fbCustom("GameStart", { game: gameKey });
  }, [started, viewing, archiveDate, gameKey]);

  if (gameDisabled) {
    return <GameShellStatic game={game} state="disabled" />;
  }

  if (!bundle.data || !bundle.data.ready) {
    return (
      <GameShellStatic
        game={game}
        state={bundle.isLoading || !bundle.isFetched ? "loading" : "unavailable"}
      />
    );
  }

  const existingPlay = bundle.data.plays.find((p) => p.game === gameKey);
  // V arhivu se vedno igra na novo (za vajo), zato stari rezultat ne zaklene uganke.
  const alreadyDone =
    !archiveDate && !finishedHereRef.current && !!(existingPlay?.solved || existingPlay?.gave_up);
  alreadyDoneRef.current = alreadyDone;

  const lockedResult: ResultInfo | null =
    alreadyDone && playResult.data
      ? {
          solved: playResult.data.solved,
          gaveUp: playResult.data.gaveUp,
          totalMs: playResult.data.totalMs,
          hintsUsed: playResult.data.hintsUsed,
          mistakes: playResult.data.mistakes,
          percentileFaster: playResult.data.percentileFaster,
          slowerCount: playResult.data.slowerCount,
          rank: playResult.data.rank,
          fastestMs: playResult.data.fastestMs,
          medianMs: playResult.data.medianMs,
          avgMs: playResult.data.avgMs,
          noHintsPct: playResult.data.noHintsPct,
          totalAttempts: playResult.data.totalAttempts,
          solvedCount: playResult.data.solvedCount,
          earlyBird: false,
          usedNoHints: playResult.data.usedNoHints,
          metric:
            gameKey === "vijuga"
              ? {
                  title: playResult.data.solved
                    ? `${bundle.data.wend?.words.length ?? 0}/${bundle.data.wend?.words.length ?? 0}`
                    : `—/${bundle.data.wend?.words.length ?? 0}`,
                }
              : undefined,
        }
      : null;

  const b = bundle.data;
  let inner: React.ReactNode = null;
  switch (gameKey as GameKey) {
    case "povezave":
      inner = (
        <PovezaveGame
          game={game}
          groups={b.povezave}
          puzzleTitle={b.povezaveTitle}
          onSubmit={handleSubmit}
        />
      );
      break;
    case "casovnica":
      inner = <CasovnicaGame game={game} items={b.casovnica} onSubmit={handleSubmit} />;
      break;
    case "vijuga":
      inner = b.wend ? (
        <VijugaGame
          game={game}
          grid={b.wend.grid}
          words={b.wend.words as Array<{ word: string; path: [number, number][] }>}
          theme={b.wend.theme}
          onSubmit={handleSubmit}
        />
      ) : (
        <div className="p-8 text-center">Ni podatkov.</div>
      );
      break;
    case "flux":
      inner = b.flux ? (
        <FluxGame game={game} size={b.flux.size} initial={b.flux.initial} onSubmit={handleSubmit} />
      ) : null;
      break;
    case "planinka":
      inner = b.zip ? (
        <PlaninkaGame
          game={game}
          size={b.zip.size}
          points={b.zip.points as { r: number; c: number; n: number }[]}
          solution={b.zip.solution as [number, number][]}
          peakName={b.zip.peak_name}
          blocked={(b.zip.blocked ?? []) as [number, number][]}
          walls={(b.zip.walls ?? []) as [number, number, number, number][]}
          onSubmit={handleSubmit}
        />
      ) : null;
      break;
    case "odmev":
      inner = b.odmev ? (
        <OdmevGame game={game} song={b.odmev} onSubmit={handleSubmit} />
      ) : (
        <div className="p-8 text-center text-sm text-muted-foreground">
          Pesem dneva še ni izbrana. Vrni se ob 5.00.
        </div>
      );
      break;
  }
  // Uvodni podatki iz dejanske objavljene uganke, ne iz statičnega besedila.
  const welcomeFact: string | undefined = (() => {
    switch (gameKey as GameKey) {
      case "povezave":
        return b.povezave?.length
          ? `${b.povezave.reduce((n, g) => n + ((g as { words?: unknown[] }).words?.length ?? 4), 0)} pojmov · ~3 min`
          : undefined;
      case "casovnica":
        return b.casovnica?.length ? `${b.casovnica.length} dogodkov · ~2 min` : undefined;
      case "vijuga":
        return b.wend?.grid?.length
          ? `${b.wend.grid.length} × ${(b.wend.grid[0] as unknown as { length: number })?.length ?? b.wend.grid.length} · ~2 min`
          : undefined;
      case "flux":
        return b.flux ? `${b.flux.size} × ${b.flux.size} · ~3 min` : undefined;
      case "planinka":
        return b.zip ? `${b.zip.size} × ${b.zip.size} · ~3 min` : undefined;
      default:
        return undefined;
    }
  })();
  const dayPlays: Partial<Record<DailyKey, DayPlay>> = {};
  for (const p of b.plays) {
    if (!(DAILY_GAME_ORDER as readonly string[]).includes(p.game)) continue;
    dayPlays[p.game as DailyKey] = {
      solved: p.solved,
      gaveUp: p.gave_up,
      totalMs: (p.duration_ms ?? 0) + (p.penalty_ms ?? 0),
      hintsUsed: p.hints_used ?? 0,
    };
  }

  const body = (
    <PuzzleNumberProvider numbers={bundle.data.numbers ?? {}} gameKey={gameKey}>
      <GameTrackingValueProvider tracker={tracker}>
        <GameProgressProvider value={{ gameKey, date, enabled: !viewing && !alreadyDone }}>
          <GameFlowProvider
            value={{
              date,
              plays: dayPlays,
              archiveDate,
              viewSolution: () => {
                goingToSolution.current = true;
                setViewing(true);
                setViewKey((k) => k + 1);
                setStarted(true);
              },
            }}
          >
            {alreadyDone && !viewing && lockedResult && (
              <ResultModal
                meta={{
                  key: game.key,
                  name: game.name,
                  color: game.color,
                  daily: isDailyGame(game.key),
                  canViewSolution: true,
                }}
                result={lockedResult}
                quiet
                onClose={() => {
                  if (goingToSolution.current) return;
                  navigate({ to: "/" });
                }}
              />
            )}
            <SolutionViewProvider value={viewing || alreadyDone}>
              {started && <div key={viewKey}>{inner}</div>}
            </SolutionViewProvider>
            {!viewing &&
              !alreadyDone &&
              (started ? null : (
                <GameWelcome
                  game={game}
                  date={date}
                  number={puzzleNumber ?? undefined}
                  editorName={(b as unknown as { editorName?: string | null }).editorName}
                  archiveDate={archiveDate}
                  fact={welcomeFact}
                  onPlay={() => setStarted(true)}
                  onRules={() => setWelcomeRulesOpen(true)}
                />
              ))}
            {welcomeRulesOpen && (
              <GameRulesSheet
                game={game}
                startLabel="Začni igro"
                onClose={() => setWelcomeRulesOpen(false)}
                onConfirm={() => {
                  setWelcomeRulesOpen(false);
                  setStarted(true);
                }}
              />
            )}
          </GameFlowProvider>
        </GameProgressProvider>
      </GameTrackingValueProvider>
    </PuzzleNumberProvider>
  );

  // Slika/misel dneva pripada današnji izdaji — v arhivu je ne prikazujemo.
  if (archiveDate) return body;
  return <DailyNoteGate date={date}>{body}</DailyNoteGate>;
}
