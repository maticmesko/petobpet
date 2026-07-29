import { useEffect } from "react";
import { DAILY_GAME_ORDER } from "@/lib/game-config";
import { formatDuration } from "@/lib/time";

/**
 * Zaključna animacija dneva — peterček zraste v celozaslonsko sliko.
 * Brez konfetov: ostajamo v uredniškem slogu.
 */
export function Celebration5({
  totalMs,
  onShare,
  onClose,
}: {
  totalMs: number;
  onShare: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try { navigator.vibrate([20, 60, 20, 60, 20, 60, 120]); } catch { /* ignore */ }
    }
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-background animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Vseh pet rešenih"
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6">
        <div className="flex w-full max-w-xs flex-col gap-2">
          {DAILY_GAME_ORDER.map((key, i) => (
            <span
              key={key}
              className="block h-2 origin-left rounded-sm"
              style={{
                backgroundColor: `var(--${key})`,
                animation: `barGrow 520ms cubic-bezier(0.22,1,0.36,1) ${i * 130}ms both`,
              }}
            />
          ))}
        </div>

        <div
          className="text-center"
          style={{ animation: "fadeUp 500ms ease 800ms both" }}
        >
          <div className="eyebrow text-muted-foreground">Dnevni komplet</div>
          <h2 className="mt-2 font-serif text-6xl font-black leading-none tracking-tight">5 / 5</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Skupni čas {formatDuration(totalMs)}
          </p>
        </div>
      </div>

      <div
        className="border-t border-foreground px-6 pt-4"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))", animation: "fadeUp 500ms ease 1000ms both" }}
      >
        <div className="flex items-baseline justify-between">
          <button onClick={onClose} className="eyebrow text-muted-foreground hover:text-foreground">
            Zapri
          </button>
          <button onClick={onShare} className="eyebrow border-b border-foreground text-foreground">
            Deli rezultat →
          </button>
        </div>
      </div>

      <style>{`
        @keyframes barGrow { from { transform: scaleX(0); opacity: 0 } to { transform: scaleX(1); opacity: 1 } }
        @keyframes fadeUp { from { transform: translateY(8px); opacity: 0 } to { transform: none; opacity: 1 } }
      `}</style>
    </div>
  );
}
