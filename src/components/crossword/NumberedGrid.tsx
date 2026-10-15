import { cellKey } from "@/lib/crossword/engine";
import { useBoardScale, useViewportShape } from "@/lib/use-board-scale";
import type { CrosswordState } from "@/lib/crossword/use-crossword";

/** Klasična oštevilčena mreža (mini, midi) — vedno v celoti na zaslonu. */
export function NumberedGrid({ state, color }: { state: CrosswordState; color: string }) {
  const { g } = state;
  const scale = useBoardScale();
  // Na položnih zaslonih je višina ozko grlo, zato mreži dovolimo večji delež
  // višine — sicer je uganka na tablici v landscape po nepotrebnem majhna.
  const { short } = useViewportShape();
  const vhShare = short ? 78 : 58;
  const remCap = 3.4 * (scale > 1 ? scale * 1.2 : 1) * (short ? 1.35 : 1);
  // Pri gostejših mrežah (midi 7×7) so polja manjša, zato črko vežemo na
  // velikost polja (~55 % višine), da ni videti prevelika kot pri mini 5×5.
  const denseGrid = g.cols > 5;
  const cellSize = `min(92vw / ${g.cols}, ${remCap}rem, ${vhShare / g.rows}dvh)`;
  return (
    <div className={`flex justify-center md:px-8 ${short ? "px-4 pt-2 pb-2" : "px-5 pt-6 pb-6"}`}>
      <div
        className="grid w-full border-[1.5px] border-foreground bg-border gap-[1px]"
        style={{
          gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))`,
          maxWidth: `min(100%, ${g.cols * remCap}rem, ${g.cols * (vhShare / g.rows)}dvh)`,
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
                        color: active ? "var(--primary-foreground)" : undefined,
                        fontSize: denseGrid
                          ? `calc(0.55 * ${cellSize})`
                          : `min(30px, calc(0.55 * ${cellSize}))`,
                      }
                }
              >
                {!block && g.nums[k] !== undefined && (
                  <span
                    className="absolute left-[3px] top-[1px] font-sans text-[9px] sm:text-[11px] leading-none opacity-55"
                    style={{ color: active ? "var(--primary-foreground)" : undefined }}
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
