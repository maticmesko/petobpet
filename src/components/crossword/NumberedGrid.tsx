import { cellKey } from "@/lib/crossword/engine";
import { useBoardScale, useViewportShape } from "@/lib/use-board-scale";
import type { CrosswordState } from "@/lib/crossword/use-crossword";

/** Klasična oštevilčena mreža (mini, midi) — vedno v celoti na zaslonu. */
export function NumberedGrid({ state, color }: { state: CrosswordState; color: string }) {
  const { g } = state;
  const scale = useBoardScale();
  // Na položnih zaslonih je višina ozko grlo, zato manj praznine okoli mreže.
  const { short } = useViewportShape();
  const remCap = 4.5 * (scale > 1 ? scale * 1.2 : 1) * (short ? 1.35 : 1);
  // Pri gostejših mrežah (midi 7×7) so polja manjša, zato črko vežemo na
  // velikost polja (~55 % višine), da ni videti prevelika kot pri mini 5×5.
  const denseGrid = g.cols > 5;
  // Velikost polja se meri po prostoru med glavo in tipkovnico (cqw/cqh iz
  // CrosswordShell), zato je mreža vedno vidna cela — tudi na nizkih telefonih.
  const padX = 40;
  const padY = short ? 16 : 32;
  const lines = 3; // obroba 2 × 1,5 px
  const cellSize =
    `min(calc((100cqw - ${padX + lines + (g.cols - 1)}px) / ${g.cols}), ` +
    `calc((100cqh - ${padY + lines + (g.rows - 1)}px) / ${g.rows}), ${remCap}rem)`;
  return (
    <div className={`flex flex-1 items-center justify-center px-5 ${short ? "py-2" : "py-4"}`}>
      <div
        className="grid gap-[1px] overflow-hidden rounded-[8px] border-[1.5px] border-foreground bg-border"
        style={{
          gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))`,
          width: `calc(${g.cols} * ${cellSize} + ${lines + (g.cols - 1)}px)`,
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
                  block ? "bg-foreground" : wrong ? "text-destructive" : ""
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
