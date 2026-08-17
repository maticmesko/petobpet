import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getPuzzleDate } from "@/lib/time";
import { getCrossword } from "@/lib/bonus.functions";
import type { CrosswordPuzzle } from "@/lib/crossword/types";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { DEFAULT_CROSSWORDS } from "@/lib/crossword/puzzles";
import { useCrossword } from "@/lib/crossword/use-crossword";
import { CrosswordShell } from "@/components/crossword/CrosswordShell";
import { NumberedGrid } from "@/components/crossword/NumberedGrid";
import { SkandiGrid } from "@/components/crossword/SkandiGrid";
import { CrosswordOverlay } from "@/components/crossword/CrosswordOverlay";
import { CrosswordExplainer } from "@/components/crossword/CrosswordExplainer";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { CrosswordSkeleton } from "@/components/GameSkeleton";

import { useGameTracking } from "@/lib/analytics/hooks";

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
  const date = getPuzzleDate();

  const q = useQuery({
    queryKey: ["crossword", variant, date],
    queryFn: () => getCrossword({ data: { variant, date } }),
    staleTime: 5 * 60 * 1000,
  });

  const meta = CROSSWORDS[variant];

  if (q.isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pt-4">
          <div className="flex items-baseline justify-between gap-3 eyebrow">
            <Link to="/" className="text-muted-foreground hover:text-foreground">
              ← Domov
            </Link>
            <span className="text-muted-foreground">Nalagam…</span>
          </div>
          <header className="mt-5 border-t border-b border-foreground py-4">
            <div
              className="flex items-center gap-2 eyebrow"
              style={{ color: `var(--${meta.color})` }}
            >
              <CrosswordIcon variant={variant} size={20} />
              <h1 className="m-0 p-0 text-[length:inherit] font-[inherit] leading-[inherit] tracking-[inherit]">
                {meta.name}
              </h1>
            </div>
            <p className="mt-2 font-serif text-lg leading-snug">{meta.shortHow}</p>
          </header>
          <div className="mt-6 pb-10">
            <CrosswordSkeleton cols={meta.cols} rows={meta.rows} />
          </div>
        </div>
      </main>
    );
  }


  if (q.data?.hidden) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-serif text-3xl font-black">Danes ni na voljo</h1>
        <p className="text-muted-foreground">Ta križanka trenutno ni objavljena.</p>
        <Link to="/" className="border-2 border-foreground px-5 py-2 eyebrow">
          Nazaj domov →
        </Link>
      </main>
    );
  }

  return <CrosswordGame variant={variant} date={date} puzzle={q.data?.puzzle ?? DEFAULT_CROSSWORDS[variant]} />;
}

function CrosswordGame({
  variant,
  date,
  puzzle,
}: {
  variant: "mini" | "midi" | "skandi";
  date: string;
  puzzle: CrosswordPuzzle;
}) {
  const meta = CROSSWORDS[variant];

  const [help, setHelp] = useState(false);
  const [closedResult, setClosedResult] = useState(false);
  const state = useCrossword(puzzle, { hints: meta.hints });

  // Merjenje enako kot pri obveznih igrah (začetek, namigi, zaključek).
  const { trackView, trackStart, trackHint, trackComplete } = useGameTracking({
    gameKey: variant,
    editionDate: date,
    puzzleId: puzzle.id ?? null,
  });
  const seenHints = useRef(0);
  const completed = useRef(false);

  useEffect(() => {
    trackView();
  }, [trackView]);

  useEffect(() => {
    if (state.filledCount > 0) trackStart({ grid: `${meta.cols}x${meta.rows}` });
  }, [state.filledCount, trackStart, meta.cols, meta.rows]);

  useEffect(() => {
    if (state.hintsUsed > seenHints.current) {
      seenHints.current = state.hintsUsed;
      trackHint(state.hintsUsed);
    }
  }, [state.hintsUsed, trackHint]);

  useEffect(() => {
    if (state.done && !completed.current) {
      completed.current = true;
      trackComplete({
        hint_count: state.hintsUsed,
        used_hint: state.hintsUsed > 0,
        elapsed_ms: state.elapsedMs,
      });
    }
  }, [state.done, state.hintsUsed, state.elapsedMs, trackComplete]);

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

      {help && <CrosswordExplainer meta={meta} onClose={() => setHelp(false)} />}

      {state.done && !closedResult && (
        <CrosswordOverlay onClose={() => setClosedResult(true)}>
          <div className="text-center border-t border-b border-foreground py-4">
            <div className="flex justify-center animate-[popIn_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
              <CrosswordIcon variant={meta.variant} size={64} className="text-foreground" />
            </div>
            <h2 className="mt-3 font-serif text-4xl font-black tracking-tight leading-[0.95] animate-fade-in">
              Rešeno
            </h2>
            <div className="mt-2 eyebrow text-muted-foreground animate-fade-in">{meta.name}</div>
            <div className="mt-3 font-serif text-3xl font-bold tabular-nums leading-none">
              {fmtTime(state.elapsedMs)}
            </div>
          </div>

          <ul className="mt-6 divide-y divide-border border-t border-b border-border">
            <li className="flex items-baseline gap-4 py-3">
              <span className="eyebrow tabular-nums text-muted-foreground w-6 shrink-0">01</span>
              <div className="flex-1 leading-snug">
                <div className="font-serif text-base font-bold leading-tight">
                  {state.hintsUsed === 0 ? "Brez namigov" : `${state.hintsUsed} ${state.hintsUsed === 1 ? "namig" : "namigov"}`}
                </div>
                <div className="mt-1 eyebrow text-muted-foreground normal-case">
                  {state.hintsUsed === 0 ? "Vse besede si našel sam." : "Namigi so odkrili posamezne črke."}
                </div>
              </div>
            </li>
            <li className="flex items-baseline gap-4 py-3">
              <span className="eyebrow tabular-nums text-muted-foreground w-6 shrink-0">02</span>
              <div className="flex-1 leading-snug">
                <div className="font-serif text-base font-bold leading-tight">
                  Mreža {meta.cols}×{meta.rows}
                </div>
                <div className="mt-1 eyebrow text-muted-foreground normal-case">{meta.tagline}</div>
              </div>
            </li>
          </ul>

          <div className="mt-6 space-y-3">
            <Link
              to="/"
              className="block w-full border-2 border-foreground bg-foreground text-background py-3 text-center eyebrow"
            >
              Nazaj domov →
            </Link>
            <button
              onClick={() => setClosedResult(true)}
              className="w-full eyebrow text-muted-foreground hover:text-foreground"
            >
              Zapri
            </button>
          </div>
        </CrosswordOverlay>
      )}

      {state.showWrong && (
        <CrosswordOverlay onClose={state.dismissWrong}>
          <div className="eyebrow" style={{ color: `var(--${meta.color})` }}>
            Skoraj
          </div>
          <h2 className="mt-1 font-serif text-4xl font-black tracking-tight leading-[0.95]">Še malo</h2>
          <p className="mt-3 font-serif text-base">
            {wrongWords === 1 ? "Ena beseda še ni pravilna." : `${wrongWords} besed še ni pravilnih.`}{" "}
            Napačne črke so označene rdeče.
          </p>
          <button
            onClick={state.dismissWrong}
            className="mt-6 w-full border-2 border-foreground bg-foreground py-3 eyebrow text-background"
          >
            Popravim
          </button>
          <button
            onClick={state.reveal}
            className="mt-2 w-full border-2 border-foreground py-3 eyebrow"
          >
            Pokaži rešitev
          </button>
        </CrosswordOverlay>
      )}
    </>
  );
}
