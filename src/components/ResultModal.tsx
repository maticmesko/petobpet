import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";

export interface ResultInfo {
  solved: boolean;
  gaveUp: boolean;
  totalMs: number;
  hintsUsed: number;
  mistakes: number;
  percentileFaster?: number;
  solvedCount?: number;
  earlyBird?: boolean;
  praise?: string;
}

export function ResultModal({ game, result, onClose }: { game: GameMeta; result: ResultInfo; onClose: () => void }) {
  const color = `var(--${game.color})`;
  const soft = `var(--${game.color}-soft)`;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl text-3xl" style={{ backgroundColor: soft, color }}>
            {result.solved ? game.emoji : "🌱"}
          </div>
          <h2 className="mt-3 text-2xl font-extrabold">
            {result.solved ? "Odlično!" : result.gaveUp ? "Naslednjič lažje." : "Zaključeno"}
          </h2>
          {result.praise && <p className="mt-1 text-sm text-muted-foreground">{result.praise}</p>}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <Stat label="Čas" value={formatDuration(result.totalMs)} />
          <Stat label="Namigi" value={String(result.hintsUsed)} />
          <Stat label="Napake" value={String(result.mistakes)} />
        </div>

        {result.solved && result.solvedCount !== undefined && (
          <div className="mt-4 space-y-2 text-sm">
            {typeof result.percentileFaster === "number" && result.percentileFaster > 0 && (
              <div className="rounded-xl p-3" style={{ backgroundColor: soft, color }}>
                <div className="font-bold">Hitrejši si bil od {result.percentileFaster}% igralcev.</div>
              </div>
            )}
            {result.earlyBird && (
              <div className="rounded-xl bg-amber-50 p-3 text-amber-800">
                <div className="font-bold">🐦 Zgodnja ptica — med prvimi 50!</div>
              </div>
            )}
            <div className="rounded-xl bg-muted p-3 text-muted-foreground text-xs">
              Danes rešilo: <b>{result.solvedCount}</b>.
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-full border border-border bg-card px-5 py-3 font-bold hover:bg-accent"
          >
            Zapri
          </button>
          <Link
            to="/"
            className="flex-1 rounded-full px-5 py-3 text-center font-bold text-primary-foreground"
            style={{ backgroundColor: color, color: "white" }}
          >
            Naprej
          </Link>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted px-2 py-3">
      <div className="text-lg font-extrabold tabular">{value}</div>
      <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}
