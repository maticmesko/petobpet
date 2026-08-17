import type { GameKey } from "@/lib/game-config";

/**
 * Nevtralni "skeleton" igralne površine — renderira se že strežniško,
 * da stran ni prazna in da je preskok postavitve čim manjši.
 */

function Block({ className = "" }: { className?: string }) {
  return <div className={`border-[1.5px] border-muted bg-muted/60 ${className}`} />;
}

function Grid({ cols, rows, cell }: { cols: number; rows: number; cell?: string }) {
  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: cols * rows }).map((_, i) => (
        <Block key={i} className={cell ?? "aspect-square"} />
      ))}
    </div>
  );
}

export function GameSkeleton({ game }: { game: GameKey }) {
  return (
    <div className="animate-pulse" aria-hidden>
      {game === "povezave" && (
        <div className="space-y-4">
          <Grid cols={4} rows={4} cell="h-16 sm:h-20" />
          <div className="flex justify-center gap-3">
            <Block className="h-9 w-28" />
            <Block className="h-9 w-28" />
          </div>
        </div>
      )}

      {game === "casovnica" && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Block key={i} className="h-16 w-full" />
          ))}
          <div className="flex justify-center">
            <Block className="mt-2 h-9 w-32" />
          </div>
        </div>
      )}

      {game === "vijuga" && (
        <div className="space-y-4">
          <Grid cols={6} rows={7} />
          <Block className="h-10 w-full" />
        </div>
      )}

      {game === "planinka" && (
        <div className="space-y-4">
          <Grid cols={7} rows={7} />
          <div className="flex justify-center">
            <Block className="h-9 w-32" />
          </div>
        </div>
      )}

      {game === "flux" && (
        <div className="space-y-4">
          <Grid cols={5} rows={5} />
          <div className="flex justify-center">
            <Block className="h-9 w-32" />
          </div>
        </div>
      )}

      {game === "odmev" && (
        <div className="space-y-4">
          <Block className="h-24 w-full" />
          <Block className="h-10 w-48" />
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Block key={i} className="h-12 w-full" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function CrosswordSkeleton({ cols, rows }: { cols: number; rows: number }) {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <Grid cols={cols} rows={rows} />
      <div className="space-y-2">
        <Block className="h-5 w-2/3" />
        <Block className="h-5 w-1/2" />
      </div>
    </div>
  );
}
