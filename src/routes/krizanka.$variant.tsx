import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { DEFAULT_CROSSWORDS } from "@/lib/crossword/puzzles";
import { useCrossword } from "@/lib/crossword/use-crossword";
import { CrosswordShell } from "@/components/crossword/CrosswordShell";
import { NumberedGrid } from "@/components/crossword/NumberedGrid";
import { SkandiGrid } from "@/components/crossword/SkandiGrid";
import { CrosswordHelp, CrosswordOverlay } from "@/components/crossword/CrosswordOverlay";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";

export const Route = createFileRoute("/krizanka/$variant")({
  head: ({ params }) => {
    const meta = isCrosswordVariant(params.variant) ? CROSSWORDS[params.variant] : null;
    const title = meta ? `${meta.name} — Top5 ob 5` : "Križanka — Top5 ob 5";
    const description = meta
      ? `${meta.tagline} Klasična slovenska križanka ${meta.cols}×${meta.rows} na Top5 ob 5.`
      : "Slovenske križanke na Top5 ob 5 — mini, midi in vikend skandinavka.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: `https://petobpet.lovable.app/krizanka/${params.variant}` }],
    };
  },
  component: CrosswordPage,
  notFoundComponent: () => <div className="p-8 text-center">Križanka ne obstaja.</div>,
});

function fmtTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

function CrosswordPage() {
  const { variant } = Route.useParams();
  if (!isCrosswordVariant(variant)) throw notFound();
  const meta = CROSSWORDS[variant];
  const puzzle = DEFAULT_CROSSWORDS[variant];

  const [help, setHelp] = useState(false);
  const [closedResult, setClosedResult] = useState(false);
  const state = useCrossword(puzzle, { hints: meta.hints });

  const wrongWords = state.showWrong
    ? state.g.entries.filter((e) => e.cells.some(([r, c]) => state.grid[r][c] !== state.g.sol[r][c]))
        .length
    : 0;

  return (
    <>
      <CrosswordShell
        meta={meta}
        state={state}
        onHelp={() => setHelp(true)}
      >
        {variant === "skandi" ? (
          <SkandiGrid state={state} color={meta.color} />
        ) : (
          <NumberedGrid state={state} color={meta.color} />
        )}
      </CrosswordShell>

      {help && <CrosswordHelp onClose={() => setHelp(false)} />}

      {state.done && !closedResult && (
        <CrosswordOverlay onClose={() => setClosedResult(true)}>
          <div className="flex items-center gap-3">
            <CrosswordIcon variant={meta.variant} size={44} className="text-foreground shrink-0" />
            <div className="eyebrow" style={{ color: `var(--${meta.color})` }}>
              {meta.name}
            </div>
          </div>
          <h2 className="mt-2 game-title">Bravo!</h2>
          <p className="mt-3 font-serif text-base">
            Rešeno v {fmtTime(state.elapsedMs)}
            {state.hintsUsed > 0
              ? ` · ${state.hintsUsed} ${state.hintsUsed === 1 ? "namig" : "namigov"}`
              : " · brez namigov"}
            .
          </p>
          <button
            onClick={() => setClosedResult(true)}
            className="mt-6 w-full border border-foreground bg-foreground py-3 eyebrow text-background"
          >
            Zapri
          </button>
          <Link
            to="/"
            className="mt-2 block w-full border border-foreground py-3 text-center eyebrow"
          >
            Domov
          </Link>
        </CrosswordOverlay>
      )}

      {state.showWrong && (
        <CrosswordOverlay onClose={state.dismissWrong}>
          <div className="eyebrow" style={{ color: `var(--${meta.color})` }}>
            Skoraj
          </div>
          <h2 className="mt-1 game-title">Še malo</h2>
          <p className="mt-3 font-serif text-base">
            {wrongWords === 1 ? "Ena beseda še ni pravilna." : `${wrongWords} besed še ni pravilnih.`}{" "}
            Napačne črke so označene rdeče.
          </p>
          <button
            onClick={state.dismissWrong}
            className="mt-6 w-full border border-foreground bg-foreground py-3 eyebrow text-background"
          >
            Popravim
          </button>
          <button
            onClick={state.reveal}
            className="mt-2 w-full border border-foreground py-3 eyebrow"
          >
            Pokaži rešitev
          </button>
        </CrosswordOverlay>
      )}
    </>
  );
}
