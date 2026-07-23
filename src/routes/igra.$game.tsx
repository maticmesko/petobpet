import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBundle, startPlay, submitPlay, ensurePlayer, finalizeDay } from "@/lib/games.functions";
import { getOrCreatePlayer } from "@/lib/player";
import { getPuzzleDate } from "@/lib/time";
import { getGame, type GameKey } from "@/lib/game-config";
import { PovezaveGame } from "@/games/PovezaveGame";
import { CasovnicaGame } from "@/games/CasovnicaGame";
import { VijugaGame } from "@/games/VijugaGame";
import { FluxGame } from "@/games/FluxGame";
import { PlaninkaGame } from "@/games/PlaninkaGame";
import type { ResultInfo } from "@/components/ResultModal";
import { GameExplainer } from "@/components/GameExplainer";

export const Route = createFileRoute("/igra/$game")({
  head: ({ params }) => {
    const g = getGame(params.game);
    return {
      meta: [
        { title: g ? `${g.name} — Top5 ob 5` : "Uganka — Top5 ob 5" },
        { name: "description", content: g?.tagline ?? "Dnevna miselna uganka." },
        { property: "og:title", content: g?.name ?? "Uganka" },
        { property: "og:description", content: g?.tagline ?? "" },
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
  async function handleSubmit(input: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
  }): Promise<ResultInfo> {
    const durationMs = Date.now() - startedAt;
    const penaltyMs = input.hintsUsed * 30_000;
    if (replaying) {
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
    qc.invalidateQueries({ queryKey: ["daily", date] });
    qc.invalidateQueries({ queryKey: ["day-stats", date] });
    qc.invalidateQueries({ queryKey: ["streak", playerId] });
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

  const [startedAt] = useState(() => Date.now());

  if (!bundle.data || !bundle.data.ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        {bundle.isLoading ? "Nalagam…" : "Današnja uganka še ni na voljo."}
      </div>
    );
  }

  const existingPlay = bundle.data.plays.find((p) => p.game === gameKey);
  if ((existingPlay?.solved || existingPlay?.gave_up) && !replaying) {
    const totalMs = (existingPlay.duration_ms ?? 0) + (existingPlay.penalty_ms ?? 0);
    const mins = Math.floor(totalMs / 60000);
    const secs = Math.floor((totalMs % 60000) / 1000);
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center">
          <div className="text-4xl">{existingPlay.solved ? "✅" : "🔓"}</div>
          <h1 className="mt-3 text-xl font-extrabold">
            {existingPlay.solved ? `${game.name} je že rešena` : `${game.name} — rešitev razkrita`}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {existingPlay.solved
              ? `Danes si to uganko že rešil${existingPlay.duration_ms ? ` v ${mins}:${String(secs).padStart(2, "0")}` : ""}. Rezultat je shranjen — lahko pa jo poskusiš rešiti še enkrat za vajo.`
              : "Rezultat za danes je že zabeležen. Lahko poskusiš rešiti uganko še enkrat za vajo."}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => setReplaying(true)}
              className="rounded-full px-4 py-2 text-sm font-bold text-white"
              style={{ backgroundColor: `var(--${game.color})` }}
            >
              🔄 Poskusi znova
            </button>
            <Link
              to="/"
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-bold"
            >
              ← Nazaj domov
            </Link>
          </div>
        </div>
      </main>
    );
  }


  const b = bundle.data;
  let inner: React.ReactNode = null;
  switch (gameKey as GameKey) {
    case "povezave":
      inner = <PovezaveGame game={game} groups={b.povezave} onSubmit={handleSubmit} />;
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
  }
  return (
    <>
      {inner}
      <GameExplainer game={game} onStart={() => {}} />
    </>
  );
}
