import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { adminGetDaily, adminStatus } from "@/lib/admin.functions";
import { getPuzzleDate } from "@/lib/time";
import { getGame, type GameKey } from "@/lib/game-config";
import { PovezaveGame } from "@/games/PovezaveGame";
import { CasovnicaGame } from "@/games/CasovnicaGame";
import { VijugaGame } from "@/games/VijugaGame";
import { FluxGame } from "@/games/FluxGame";
import { PlaninkaGame } from "@/games/PlaninkaGame";
import { OdmevGame } from "@/games/OdmevGame";
import type { ResultInfo } from "@/components/ResultModal";

export const Route = createFileRoute("/admin/preview/$game")({
  validateSearch: z.object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  }),
  head: ({ params }) => {
    const game = getGame(params.game);
    const title = game ? `Predogled: ${game.name} — Top5ob5` : "Predogled uganke — Top5ob5";
    const description = game
      ? `Admin predogled igre ${game.name} pred objavo.`
      : "Admin predogled dnevne uganke pred objavo.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: PreviewPage,
});

function PreviewPage() {
  const { game: gameKey } = Route.useParams();
  const search = Route.useSearch();
  const game = getGame(gameKey);
  if (!game) throw notFound();
  const date = search.date ?? getPuzzleDate();
  const [startedAt] = useState(() => Date.now());

  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  const bundle = useQuery({
    queryKey: ["admin-daily-preview", date],
    queryFn: () => adminGetDaily({ data: { date } }),
    enabled: Boolean(status.data?.authed),
  });

  if (status.isLoading) return <Wrap>Preverjam admin dostop…</Wrap>;
  if (!status.data?.authed)
    return (
      <Wrap>
        Prijavi se v{" "}
        <Link to="/admin" className="underline font-bold">
          /admin
        </Link>
        .
      </Wrap>
    );
  if (bundle.isLoading) return <Wrap>Nalagam…</Wrap>;
  const b = bundle.data;
  if (!b || !b.exists)
    return (
      <Wrap>
        Za {date} še ni nastavljenih ugank. Uredi v{" "}
        <Link to="/admin" className="underline">
          Urniku
        </Link>
        .
      </Wrap>
    );

  const handleSubmit = async (input: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
  }): Promise<ResultInfo> => {
    const totalMs = Date.now() - startedAt + input.hintsUsed * 30_000;
    return {
      solved: input.solved,
      gaveUp: input.gaveUp,
      totalMs,
      hintsUsed: input.hintsUsed,
      mistakes: input.mistakes,
      praise: "PREVIEW — rezultat ni shranjen.",
    };
  };

  return (
    <>
      <div className="fixed top-0 inset-x-0 z-40 bg-amber-500 text-black text-xs font-bold py-1 text-center">
        PREVIEW · {date} ·{" "}
        <Link to="/admin" className="underline">
          nazaj v admin
        </Link>
      </div>
      <div className="pt-6">
        {(() => {
          switch (gameKey as GameKey) {
            case "povezave":
              return <PovezaveGame game={game} groups={b.povezave} onSubmit={handleSubmit} />;
            case "casovnica":
              return <CasovnicaGame game={game} items={b.casovnica} onSubmit={handleSubmit} />;
            case "vijuga":
              if (!b.wend) return <Wrap>Ni vijuge.</Wrap>;
              return (
                <VijugaGame
                  game={game}
                  grid={b.wend.grid}
                  words={b.wend.words as Array<{ word: string; path: [number, number][] }>}
                  theme={b.wend.theme}
                  onSubmit={handleSubmit}
                />
              );
            case "flux":
              if (!b.flux) return <Wrap>Ni FLUX plošče.</Wrap>;
              return (
                <FluxGame
                  game={game}
                  size={b.flux.size}
                  initial={b.flux.initial}
                  onSubmit={handleSubmit}
                />
              );
            case "planinka":
              if (!b.zip) return <Wrap>Ni planinke.</Wrap>;
              return (
                <PlaninkaGame
                  game={game}
                  size={b.zip.size}
                  points={b.zip.points as { r: number; c: number; n: number }[]}
                  solution={b.zip.solution as [number, number][]}
                  peakName={b.zip.peak_name}
                  onSubmit={handleSubmit}
                />
              );
            case "odmev": {
              const s = b.odmev;
              if (!s)
                return (
                  <Wrap>
                    Za ta datum ni nastavljene pesmi. Uredi v{" "}
                    <Link to="/admin" className="underline">
                      Urniku
                    </Link>
                    .
                  </Wrap>
                );
              return (
                <OdmevGame
                  game={game}
                  song={{
                    title: s.title,
                    artist: s.artist,
                    previewUrl: s.preview_url,
                    artworkUrl: null,
                    itunesId: s.itunes_track_id,
                    category: s.category,
                    clipStartMs: s.clip_start_ms ?? 0,
                  }}
                  onSubmit={handleSubmit}
                />
              );
            }
          }
          return null;
        })()}
      </div>
    </>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground p-8">
      {children}
    </div>
  );
}
