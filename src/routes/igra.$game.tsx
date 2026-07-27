import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getDailyBundle, startPlay, submitPlay, ensurePlayer, finalizeDay } from "@/lib/games.functions";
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
import type { ResultInfo } from "@/components/ResultModal";
import { GameExplainer } from "@/components/GameExplainer";
import { DailyNoteGate } from "@/components/DailyNoteGate";
import { PuzzleNumberProvider } from "@/lib/puzzle-number-context";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/igra/$game")({
  head: ({ params }) => {
    const g = getGame(params.game);
    return {
      meta: [
        { title: g ? `${g.name} — Top5 ob 5` : "Uganka — Top5 ob 5" },
        { name: "description", content: g?.tagline ?? "Dnevna miselna uganka." },
        { property: "og:title", content: g?.name ?? "Uganka" },
        { property: "og:description", content: g?.tagline ?? "" },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: GamePage,
  notFoundComponent: () => (
    <div className="p-8 text-center">Igra ne obstaja.</div>
  ),
});

function GamePage() {
  const { game: gameKey } = Route.useParams();
  const game = getGame(gameKey);
  if (!game) throw notFound();

  const [playerId, setPlayerId] = useState("");
  const date = getPuzzleDate();
  const qc = useQueryClient();

  useEffect(() => {
    const rec = getOrCreatePlayer();
    setPlayerId(rec.id);
    ensurePlayer({ data: { playerId: rec.id } })
      .then(() => startPlay({ data: { playerId: rec.id, date, game: gameKey } }))
      .catch(() => {});
  }, [gameKey, date]);

  const bundle = useQuery({
    queryKey: ["daily", date, playerId],
    queryFn: () => getDailyBundle({ data: { playerId, date } }),
  });

  const [replaying, setReplaying] = useState(false);
  const alreadyDoneRef = useRef(false);
  async function handleSubmit(input: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
  }): Promise<ResultInfo> {
    const durationMs = Date.now() - startedAt;
    const penaltyMs = input.hintsUsed * 30_000;
    if (replaying || alreadyDoneRef.current) {
      return {
        solved: input.solved,
        gaveUp: input.gaveUp,
        totalMs: durationMs + penaltyMs,
        hintsUsed: input.hintsUsed,
        mistakes: input.mistakes,
        percentileFaster: undefined,
        solvedCount: 0,
        earlyBird: false,
        praise: input.solved ? "Vaja dela mojstra! (rezultat ni shranjen)" : undefined,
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
    // Try finalize (updates streak if all 5 solved)
    finalizeDay({ data: { playerId, date } }).catch(() => {});
    // Also record to Družbe leaderboard if the player is signed in.
    supabase.auth.getSession().then(({ data: s }) => {
      if (!s.session) return;
      submitGroupScore({
        data: {
          date, game: gameKey,
          solved: input.solved, gaveUp: input.gaveUp,
          mistakes: input.mistakes, hintsUsed: input.hintsUsed,
          durationMs, penaltyMs,
        },
      }).catch(() => {});
    }).catch(() => {});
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
      solvedCount: res.solvedCount,
      earlyBird: res.earlyBird,
      praise: input.solved ? "Bravo, en korak bližje popolnemu petku!" : undefined,
    };
  }

  const [started, setStarted] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  useEffect(() => { if (started) setStartedAt(Date.now()); }, [started]);

  if (!bundle.data || !bundle.data.ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        {bundle.isLoading ? "Nalagam…" : "Današnja uganka še ni na voljo."}
      </div>
    );
  }

  const existingPlay = bundle.data.plays.find((p) => p.game === gameKey);
  const alreadyDone = !!(existingPlay?.solved || existingPlay?.gave_up);
  alreadyDoneRef.current = alreadyDone;
  const solvedBannerMs = alreadyDone
    ? (existingPlay!.duration_ms ?? 0) + (existingPlay!.penalty_ms ?? 0)
    : 0;
  const solvedBanner = alreadyDone && !replaying ? (
    <div className="mx-auto mt-3 w-full max-w-md md:max-w-2xl lg:max-w-3xl px-5 md:px-8">
      <div className="border-t border-b border-foreground py-3 flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <div className="eyebrow" style={{ color: `var(--${game.color})` }}>
            {existingPlay!.solved ? "Rešeno" : "Razkrito"}
          </div>
          {existingPlay!.solved && existingPlay!.duration_ms != null && (
            <div className="mt-0.5 font-serif font-bold text-base tabular-nums leading-tight">
              {Math.floor(solvedBannerMs / 60000)}:{String(Math.floor((solvedBannerMs % 60000) / 1000)).padStart(2, "0")}
            </div>
          )}
          <div className="mt-0.5 eyebrow text-muted-foreground normal-case">
            Rezultat je shranjen. Igraš za vajo.
          </div>
        </div>
        <button
          onClick={() => setReplaying(true)}
          className="eyebrow border-b border-foreground text-foreground shrink-0"
        >
          Igraj znova →
        </button>
      </div>
    </div>
  ) : null;



  const b = bundle.data;
  let inner: React.ReactNode = null;
  switch (gameKey as GameKey) {
    case "povezave":
      inner = <PovezaveGame game={game} groups={b.povezave} puzzleTitle={b.povezaveTitle} onSubmit={handleSubmit} />;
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
      ) : <div className="p-8 text-center">Ni podatkov.</div>;
      break;
    case "flux":
      inner = b.flux ? <FluxGame game={game} size={b.flux.size} initial={b.flux.initial} onSubmit={handleSubmit} /> : null;
      break;
    case "planinka":
      inner = b.zip ? (
        <PlaninkaGame
          game={game}
          size={b.zip.size}
          points={b.zip.points as { r: number; c: number; n: number }[]}
          solution={b.zip.solution as [number, number][]}
          peakName={b.zip.peak_name}
          onSubmit={handleSubmit}
        />
      ) : null;
      break;
    case "odmev":
      inner = b.odmev ? (
        <OdmevGame game={game} song={b.odmev} onSubmit={handleSubmit} />
      ) : <div className="p-8 text-center text-sm text-muted-foreground">Pesem dneva še ni izbrana. Vrni se ob 5.00.</div>;
      break;
  }
  return (
    <DailyNoteGate date={date}>
      <PuzzleNumberProvider numbers={bundle.data.numbers ?? {}} gameKey={gameKey}>
        {solvedBanner}
        {started && inner}
        <GameExplainer game={game} onStart={() => setStarted(true)} />
      </PuzzleNumberProvider>
    </DailyNoteGate>
  );
}
