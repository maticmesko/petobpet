import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CrosswordKeyboard } from "./CrosswordKeyboard";
import type { CrosswordState } from "@/lib/crossword/use-crossword";
import type { CrosswordMeta } from "@/lib/crossword/config";

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Skupna ovojnica v slogu Top5 ob 5: utility vrstica, uredniška glava, tipkovnica. */
export function CrosswordShell({
  meta,
  state,
  children,
  onHelp,
  compact = false,
}: {
  meta: CrosswordMeta;
  state: CrosswordState;
  children: ReactNode;
  onHelp: () => void;
  /** Skandinavka: brez velikega naslova, da je več prostora za mrežo. */
  compact?: boolean;
}) {
  const color = `var(--${meta.color})`;
  const pct = Math.round((state.filledCount / state.totalCount) * 100);
  const clue = state.cur;

  return (
    <main className="flex min-h-[100dvh] flex-col bg-background">
      <div className="mx-auto w-full max-w-md md:max-w-2xl px-5 md:px-8 pt-4">
        <div className="flex items-baseline justify-between gap-3 eyebrow">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            ← Domov
          </Link>
          <div className="flex items-baseline gap-3">
            <span className="tabular-nums text-muted-foreground">{fmt(state.elapsedMs)}</span>
            <button
              onClick={state.useHint}
              disabled={!state.cur || state.hintsLeft === 0 || state.done}
              className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              Namig · {state.hintsLeft}
            </button>
            <button onClick={onHelp} className="eyebrow text-muted-foreground hover:text-foreground">
              Pomoč
            </button>
          </div>
        </div>

        {compact && <h1 className="sr-only">{meta.name}</h1>}
        {!compact && (
          <header className="mt-4 border-t border-foreground pt-3">
            <h1 className="game-title">{meta.name}</h1>
          </header>
        )}
        <div className="mt-3 h-[3px] w-full bg-border">
          <div
            className="h-full transition-[width] duration-300"
            style={{ width: `${pct}%`, backgroundColor: color }}
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">{children}</div>

      <div className="mx-auto w-full max-w-md md:max-w-2xl px-5 md:px-8">
        <div className="flex items-center gap-3 border-t border-b border-foreground py-3">
          <button
            onClick={() => state.stepWord(-1)}
            aria-label="Prejšnje geslo"
            className="h-11 w-11 shrink-0 border-[1.5px] border-foreground active:bg-muted"
          >
            ◀
          </button>
          <div className="min-w-0 flex-1">
            <div className="eyebrow" style={{ color }}>
              {clue
                ? `${clue.num ? `${clue.num}. ` : ""}${clue.dir === "H" ? "▶" : "▼"} ${clue.len}`
                : "Začnite"}
            </div>
            <div className="mt-0.5 font-serif text-lg leading-snug">
              {clue ? clue.clue : "Dotaknite se mreže"}
            </div>
          </div>
          <button
            onClick={() => state.stepWord(1)}
            aria-label="Naslednje geslo"
            className="h-11 w-11 shrink-0 border-[1.5px] border-foreground active:bg-muted"
          >
            ▶
          </button>
        </div>
      </div>

      <CrosswordKeyboard
        onLetter={state.typeLetter}
        onDelete={state.backspace}
        disabled={state.done}
      />
    </main>
  );
}
