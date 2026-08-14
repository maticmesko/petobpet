import { cellKey } from "@/lib/crossword/engine";
import type { CrosswordState } from "@/lib/crossword/use-crossword";

/** Klasična oštevilčena mreža (mini, midi) — vedno v celoti na zaslonu. */
export function NumberedGrid({ state, color }: { state: CrosswordState; color: string }) {
  const { g } = state;
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-4">
      <div
        className="grid w-full border-[1.5px] border-foreground bg-border gap-[1px]"
        style={{
          gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))`,
          maxWidth: `min(100%, ${g.cols * 3.4}rem)`,
        }}
      >
        {g.pat.map((row, r) =>
          row.map((ch, c) => {
            const k = cellKey(r, c);
            const block = ch === "#";
            const active = state.isCellActive(r, c);
            const inWord = state.isCellInWord(r, c);
            const wrong = state.isCellWrong(r, c);
            return (
              <button
                key={k}
                type="button"
                disabled={block}
                onClick={() => state.pickCell(r, c)}
                aria-label={`Polje ${r + 1}, ${c + 1}`}
                className={`relative flex aspect-square items-center justify-center font-sans font-extrabold uppercase leading-none focus-visible:outline-none ${
                  block ? "bg-foreground/85" : wrong ? "text-destructive" : ""
                }`}
                style={
                  block
                    ? undefined
                    : {
                        backgroundColor: active
                          ? `var(--${color})`
                          : inWord
                            ? `var(--${color}-soft)`
                            : "var(--color-card)",
                        color: active ? "#fff" : undefined,
                        fontSize: "clamp(1rem, 5.2vw, 1.6rem)",
                      }
                }
              >
                {!block && g.nums[k] !== undefined && (
                  <span
                    className="absolute left-[3px] top-[1px] font-sans text-[9px] leading-none opacity-55"
                    style={{ color: active ? "#fff" : undefined }}
                  >
                    {g.nums[k]}
                  </span>
                )}
                {!block && state.grid[r][c]}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
