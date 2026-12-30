import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getPuzzleDate } from "@/lib/time";
import { getCrossword } from "@/lib/bonus.functions";
import type { CrosswordPuzzle } from "@/lib/crossword/types";
import { CROSSWORDS, isCrosswordVariant } from "@/lib/crossword/config";
import { useCrossword } from "@/lib/crossword/use-crossword";
import { CrosswordShell } from "@/components/crossword/CrosswordShell";
import { NumberedGrid } from "@/components/crossword/NumberedGrid";
import { SkandiGrid } from "@/components/crossword/SkandiGrid";
import { useCompletion } from "@/components/completion/GameCompletion";
import { PageNav, PageShell } from "@/components/layout/PageShell";
import { CrosswordExplainer } from "@/components/crossword/CrosswordExplainer";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { CrosswordSkeleton } from "@/components/GameSkeleton";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { ResultModal } from "@/components/ResultModal";
import { loadResult } from "@/lib/crossword/engine";
import { GameFlowProvider } from "@/lib/game-flow";

import { useGameTracking } from "@/lib/analytics/hooks";
import { AccessGate } from "@/components/billing/AccessGate";
import { markArchiveDone, markArchiveStarted } from "@/lib/archive-progress";

export const Route = createFileRoute("/igra/krizanka/$variant")({
  validateSearch: (search: Record<string, unknown>): { d?: string } => ({
    d: typeof search.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search.d) ? search.d : undefined,
  }),
  head: ({ params }) => {
    const meta = isCrosswordVariant(params.variant) ? CROSSWORDS[params.variant] : null;
    const title = meta ? `${meta.name} — Top5ob5` : "Križanka — Top5ob5";
    const description = meta
      ? `${meta.tagline} Klasična slovenska križanka ${meta.cols}×${meta.rows} na Top5ob5.`
      : "Slovenske križanke na Top5ob5 — mini, midi in vikend skandinavka.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: `https://5ob5.si/krizanka/${params.variant}` }],
    };
  },
  component: GatedCrosswordPage,
  notFoundComponent: () => <div className="p-8 text-center">Križanka ne obstaja.</div>,
});

function GatedCrosswordPage() {
  const { variant } = Route.useParams();
  return (
    <AccessGate game={variant} date={Route.useSearch().d ?? getPuzzleDate()}>
      <CrosswordPage />
    </AccessGate>
  );
}

function CrosswordPage() {
  const { variant } = Route.useParams();
  if (!isCrosswordVariant(variant)) throw notFound();
  const search = Route.useSearch();
  const today = getPuzzleDate();
  const archiveDate = search.d && search.d < today ? search.d : null;
  const date = archiveDate ?? today;

  const q = useQuery({
    queryKey: ["crossword", variant, date],
    queryFn: () => getCrossword({ data: { variant, date } }),
    staleTime: 5 * 60 * 1000,
  });

  const meta = CROSSWORDS[variant];
  const [started, setStarted] = useState(false);
  const [welcomeRules, setWelcomeRules] = useState(false);
  const [checkedSaved, setCheckedSaved] = useState(false);
  useEffect(() => {
    setStarted(false);
    setCheckedSaved(false);
  }, [variant, date]);
  useEffect(() => {
    if (!q.data?.puzzle) return;
    setStarted(!!loadResult(q.data.puzzle.id));
    setCheckedSaved(true);
  }, [q.data?.puzzle?.id]);
  const welcomeMeta = { ...meta, key: variant, emoji: "", route: `/igra/krizanka/${variant}` };

  useEffect(() => {
    if (archiveDate) markArchiveStarted(archiveDate, variant);
  }, [archiveDate, variant]);

  if (q.isLoading) {
    return (
      <PageShell width="wide">
        <PageNav right={<span>Nalagam…</span>} />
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
      </PageShell>
    );
  }

  if (q.data?.hidden || !q.data?.puzzle) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-serif text-3xl font-black">Danes ni na voljo</h1>
        <p className="text-muted-foreground">Ta križanka danes ni objavljena.</p>
        <Link to="/" className="border-2 border-foreground px-5 py-2 eyebrow">
          Nazaj domov →
        </Link>
      </main>
    );
  }

  if (!started || !checkedSaved)
    return (
      <>
        <GameWelcome
          game={welcomeMeta}
          date={date}
          archiveDate={archiveDate}
          fact={`${q.data.puzzle.cols} × ${q.data.puzzle.rows}`}
          icon={<CrosswordIcon variant={variant} size={96} />}
          onPlay={() => setStarted(true)}
          onRules={() => setWelcomeRules(true)}
        />
        {welcomeRules && (
          <GameRulesSheet
            game={welcomeMeta}
            icon={<CrosswordIcon variant={variant} size={40} />}
            rules={[
              variant === "skandi"
                ? "Namigi so v mreži; puščica določa smer gesla."
                : "Izberi polje in vpiši geslo po oštevilčenem opisu.",
              "Ponoven dotik istega polja zamenja smer. Med gesli se lahko premikaš s puščicama.",
              "Namig razkrije črko. Ko pravilno izpolniš mrežo, se prikaže tvoj rezultat.",
            ]}
            startLabel="Igraj"
            onClose={() => setWelcomeRules(false)}
            onConfirm={() => {
              setWelcomeRules(false);
              setStarted(true);
            }}
          />
        )}
      </>
    );
  return (
    <CrosswordGame
      key={`${variant}:${date}`}
      variant={variant}
      date={date}
      archiveDate={archiveDate}
      puzzle={q.data.puzzle}
    />
  );
}

function CrosswordGame({
  variant,
  date,
  archiveDate,
  puzzle,
}: {
  variant: "mini" | "midi" | "skandi";
  date: string;
  archiveDate?: string | null;
  puzzle: CrosswordPuzzle;
}) {
  const meta = CROSSWORDS[variant];

  const [help, setHelp] = useState(false);
  const [viewingSolution, setViewingSolution] = useState(false);
  const state = useCrossword(puzzle, { hints: meta.hints });

  // Enak zaključni zaslon kot pri dnevnih igrah.
  const completionMeta = {
    key: variant,
    name: meta.name,
    color: meta.color,
    daily: false,
    canViewSolution: true,
    icon: <CrosswordIcon variant={meta.variant} size={64} className="text-foreground" />,
  };
  const completion = useCompletion(completionMeta);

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
    if (state.done && !state.locked && !completed.current) {
      completed.current = true;
      if (archiveDate) markArchiveDone(archiveDate, variant);
      trackComplete({
        hint_count: state.hintsUsed,
        used_hint: state.hintsUsed > 0,
        elapsed_ms: state.elapsedMs,
      });
      completion.finish({
        solved: true,
        gaveUp: false,
        totalMs: state.elapsedMs,
        hintsUsed: state.hintsUsed,
        mistakes: 0,
        hideTimeFacts: true,
        metric: { title: `Mreža ${meta.cols}×${meta.rows}`, body: meta.tagline },
      });
    }
  }, [
    state.done,
    state.locked,
    state.hintsUsed,
    state.elapsedMs,
    trackComplete,
    completion,
    meta.cols,
    meta.rows,
    meta.tagline,
  ]);

  return (
    <GameFlowProvider
      value={{ date, plays: {}, archiveDate, viewSolution: () => setViewingSolution(true) }}
    >
      <CrosswordShell meta={meta} state={state} onHelp={() => setHelp(true)}>
        {variant === "skandi" ? (
          <SkandiGrid state={state} color={meta.color} />
        ) : (
          <NumberedGrid state={state} color={meta.color} />
        )}
      </CrosswordShell>

      {help && <CrosswordExplainer meta={meta} onClose={() => setHelp(false)} />}

      {completion.node}
      {state.lockedResult && !viewingSolution && (
        <ResultModal
          meta={completionMeta}
          quiet
          result={{
            solved: !state.lockedResult.gaveUp,
            gaveUp: state.lockedResult.gaveUp,
            totalMs: state.lockedResult.totalMs,
            hintsUsed: state.lockedResult.hintsUsed,
            mistakes: 0,
            hideTimeFacts: true,
          }}
          onClose={() => setViewingSolution(true)}
        />
      )}
    </GameFlowProvider>
  );
}
