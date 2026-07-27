import { useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import type { GameMeta } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";
import { GameIcon } from "@/components/icons/GameIcon";
import { BrandBars } from "@/components/BrandBars";
import { DAILY_GAME_KEYS } from "@/lib/game-config";
import { useCurrentPuzzleNumber } from "@/lib/puzzle-number-context";
import { formatPuzzleNumber } from "@/lib/puzzle-number";

function playSuccessSound() {
  try {
    const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;
    // Uplifting major triad arpeggio (C5, E5, G5, C6) + soft sparkle
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t = now + i * 0.09;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
    // final shimmer
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = "sine";
    o2.frequency.setValueAtTime(1568, now + 0.4);
    o2.frequency.exponentialRampToValueAtTime(2637, now + 0.9);
    g2.gain.setValueAtTime(0, now + 0.4);
    g2.gain.linearRampToValueAtTime(0.14, now + 0.45);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    o2.connect(g2).connect(ctx.destination);
    o2.start(now + 0.4);
    o2.stop(now + 1.1);
    setTimeout(() => ctx.close().catch(() => {}), 1400);
  } catch { /* ignore */ }
}

function playFailSound() {
  try {
    const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(392, now);
    o.frequency.exponentialRampToValueAtTime(196, now + 0.4);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.55);
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch { /* ignore */ }
}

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
  extraFacts?: Array<{ icon: string; title: string; body?: string }>;
}

export function ResultModal({ game, result, onClose }: { game: GameMeta; result: ResultInfo; onClose: () => void }) {
  const color = `var(--${game.color})`;
  const facts = buildFacts(result);

  useEffect(() => {
    if (result.solved) {
      playSuccessSound();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try { navigator.vibrate([30, 40, 30, 40, 80]); } catch { /* ignore */ }
      }
    } else {
      playFailSound();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try { navigator.vibrate(120); } catch { /* ignore */ }
      }
    }
  }, [result.solved]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 animate-fade-in">
      <div className="w-full max-w-md rounded-none border-2 border-foreground shadow-none bg-background p-6 animate-scale-in relative">
        <div className="text-center border-t border-b border-foreground py-4">
          <div className="flex justify-center animate-[popIn_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
            <GameIcon game={game.key} size={64} className="text-foreground" />
          </div>
          <h2 className="mt-3 font-serif text-4xl font-black tracking-tight leading-[0.95] animate-fade-in" style={{ animationDelay: "0.15s", animationFillMode: "both" }}>
            {result.solved ? "Bravo!" : result.gaveUp ? "Naslednjič lažje" : "Zaključeno"}
          </h2>
          <div className="mt-2 eyebrow text-muted-foreground animate-fade-in" style={{ animationDelay: "0.25s", animationFillMode: "both" }}>
            {game.name}
            <PuzzleNumberSuffix />
          </div>
        </div>

        {result.solved && (DAILY_GAME_KEYS as readonly string[]).includes(game.key) && (
          <div className="mt-4 flex justify-center animate-fade-in" style={{ animationDelay: "0.3s", animationFillMode: "both" }}>
            <BrandBars variant="single" active={game.key} size="md" />
          </div>
        )}

        {result.solved && facts.length > 0 && (
          <ul className="mt-6 divide-y divide-border border-t border-b border-border">
            {facts.map((f, i) => (
              <li
                key={i}
                className="flex items-baseline gap-4 py-3 animate-fade-in"
                style={{ animationDelay: `${0.4 + i * 0.08}s`, animationFillMode: "both" }}
              >
                <span className="eyebrow tabular-nums text-muted-foreground w-6 shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1 leading-snug">
                  <div className="font-serif text-base font-bold leading-tight">{f.title}</div>
                  {f.body && <div className="mt-1 eyebrow text-muted-foreground normal-case">{f.body}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-baseline justify-between animate-fade-in" style={{ animationDelay: `${0.4 + facts.length * 0.08 + 0.1}s`, animationFillMode: "both" }}>
          <button
            onClick={onClose}
            className="eyebrow text-muted-foreground hover:text-foreground"
          >
            Zapri
          </button>
          <Link
            to="/"
            className="eyebrow border-b border-foreground text-foreground"
          >
            Naprej →
          </Link>
        </div>

        <style>{`
          @keyframes popIn {
            0% { transform: scale(0) rotate(-180deg); opacity: 0; }
            60% { transform: scale(1.15) rotate(6deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
        `}</style>
      </div>
    </div>
  );
}

interface Fact { icon: string; title: string; body?: string }

function timeOfDayFact(): Fact | null {
  const now = new Date();
  const h = now.getHours();
  const day = now.getDay(); // 0 Sun .. 6 Sat
  if (h < 6) return { icon: "🌙", title: "Nočna sova", body: "Miselni trening v tišini noči." };
  if (h < 9) return { icon: "🐦", title: "Zgodnja ptica", body: "Sveži možgani, sveža uganka." };
  if (h >= 12 && h < 14) return { icon: "☕", title: "Odmor za kosilo", body: "Vitamin za popoldne." };
  if (h >= 22) return { icon: "🌜", title: "Pozno v noč", body: "Zadnji miselni sprint dneva." };
  if (day === 0 || day === 6) return { icon: "🛋️", title: "Vikend bojevnik", body: "Prosti dnevi, polni možgani." };
  return null;
}

function buildFacts(r: ResultInfo): Fact[] {
  if (!r.solved) return [];
  const f: Fact[] = [];
  if (r.extraFacts) for (const e of r.extraFacts) f.push(e);
  f.push({ icon: "⏱️", title: `Čas: ${formatDuration(r.totalMs)}`, body: r.hintsUsed ? `Z ${r.hintsUsed} namigi.` : "Brez namigov." });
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
  if (r.hintsUsed >= 3) {
    f.push({ icon: "💡", title: `${r.hintsUsed} namigov`, body: "Vsak korak šteje — glavno je, da si prišel do konca." });
  }
  if (r.earlyBird) {
    f.push({ icon: "🐦", title: "Med prvimi 50", body: "Zjutraj brez vrste." });
  }
  const tod = timeOfDayFact();
  if (tod && !(r.earlyBird && tod.title === "Zgodnja ptica")) f.push(tod);
  if (typeof r.solvedCount === "number" && r.solvedCount >= 100) {
    f.push({ icon: "👥", title: `Danes s teboj: ${r.solvedCount} igralcev`, body: "Cela redakcija na eni uganki." });
  }
  return f;
}

function PuzzleNumberSuffix() {
  const n = useCurrentPuzzleNumber();
  if (!n) return null;
  return <span className="tabular-nums"> · {formatPuzzleNumber(n)}</span>;
}
