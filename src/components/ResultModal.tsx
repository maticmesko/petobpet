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
  slowerCount?: number;
  rank?: number;
  fastestMs?: number;
  medianMs?: number;
  avgMs?: number;
  noHintsPct?: number;
  totalAttempts?: number;
  solvedCount?: number;
  earlyBird?: boolean;
  usedNoHints?: boolean;
  praise?: string;
}

export function ResultModal({ game, result, onClose }: { game: GameMeta; result: ResultInfo; onClose: () => void }) {
  const color = `var(--${game.color})`;
  const facts = buildFacts(result);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-4xl">{result.solved ? "✨" : "🌱"}</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
            {result.solved ? "Rešeno" : result.gaveUp ? "Naslednjič lažje" : "Zaključeno"}
          </h2>
          <div className="mt-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {game.name} · {formatDuration(result.totalMs)}
          </div>
        </div>

        {result.solved && facts.length > 0 && (
          <ul className="mt-5 space-y-2">
            {facts.map((f, i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
                <span className="text-lg leading-none">{f.icon}</span>
                <div className="flex-1 text-sm leading-snug">
                  <div className="font-bold">{f.title}</div>
                  {f.body && <div className="text-xs text-muted-foreground">{f.body}</div>}
                </div>
              </li>
            ))}
          </ul>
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
            className="flex-1 rounded-full px-5 py-3 text-center font-bold text-white"
            style={{ backgroundColor: color }}
          >
            Naprej
          </Link>
        </div>
      </div>
    </div>
  );
}

interface Fact { icon: string; title: string; body?: string }

function buildFacts(r: ResultInfo): Fact[] {
  if (!r.solved) return [];
  const f: Fact[] = [];
  f.push({ icon: "⏱️", title: `Čas: ${formatDuration(r.totalMs)}`, body: r.hintsUsed ? `Vključno s kaznimi za ${r.hintsUsed} namigov` : "Brez kazni." });
  if (typeof r.rank === "number" && r.rank > 0 && (r.solvedCount ?? 0) > 0) {
    f.push({ icon: "🏅", title: `${r.rank}. mesto danes`, body: `Med ${r.solvedCount} igralci, ki so rešili to uganko.` });
  }
  if (typeof r.percentileFaster === "number" && r.percentileFaster > 0) {
    f.push({ icon: "⚡", title: `Hitrejši od ${r.percentileFaster}% igralcev`, body: r.slowerCount ? `Prehitel/a si ${r.slowerCount} ljudi.` : undefined });
  }
  if (typeof r.medianMs === "number" && r.medianMs > 0) {
    const diff = r.medianMs - r.totalMs;
    if (diff > 0) f.push({ icon: "📊", title: `${formatDuration(diff)} pod povprečjem`, body: `Mediana danes: ${formatDuration(r.medianMs)}.` });
    else f.push({ icon: "📊", title: `Mediana danes: ${formatDuration(r.medianMs)}`, body: `Tvoj čas: ${formatDuration(r.totalMs)}.` });
  }
  if (typeof r.fastestMs === "number" && r.fastestMs > 0 && r.fastestMs !== r.totalMs) {
    f.push({ icon: "🚀", title: `Najhitrejši danes: ${formatDuration(r.fastestMs)}`, body: r.totalMs === r.fastestMs ? "To si ti!" : undefined });
  }
  if (r.usedNoHints) {
    if (typeof r.noHintsPct === "number" && r.noHintsPct > 0 && r.noHintsPct < 100) {
      f.push({ icon: "🧠", title: "Brez namigov", body: `Samo ${r.noHintsPct}% igralcev je rešilo brez pomoči.` });
    } else {
      f.push({ icon: "🧠", title: "Brez namigov", body: "Čisto po svoje." });
    }
  }
  if (r.earlyBird) {
    f.push({ icon: "🐦", title: "Zgodnja ptica", body: "Med prvimi 50 igralci danes." });
  }
  return f;
}
