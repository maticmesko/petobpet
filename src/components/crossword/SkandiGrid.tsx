import { useEffect, useRef, useState } from "react";
import { cellKey } from "@/lib/crossword/engine";
import type { CrosswordState } from "@/lib/crossword/use-crossword";

const CS = 42;
const GAP = 1.5;

/** Skandinavka: namigi v mreži, puščica pove smer. Mreža se povečuje in vleče. */
export function SkandiGrid({ state, color }: { state: CrosswordState; color: string }) {
  const { g } = state;
  const stageRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ s: 1, tx: 0, ty: 0 });
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);

  const gw = g.cols * CS + (g.cols - 1) * GAP;
  const gh = g.rows * CS + (g.rows - 1) * GAP;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = Math.min((el.clientWidth - 8) / gw, (el.clientHeight - 8) / gh, 1.6);
    setView({
      s: fit,
      tx: (el.clientWidth - gw * fit) / 2,
      ty: (el.clientHeight - gh * fit) / 2,
    });
  }, [gw, gh]);

  function zoom(f: number) {
    const el = stageRef.current;
    if (!el) return;
    setView((v) => {
      const ns = Math.max(0.5, Math.min(2.6, v.s * f));
      const cx = el.clientWidth / 2;
      const cy = el.clientHeight / 2;
      return {
        s: ns,
        tx: cx - (cx - v.tx) * (ns / v.s),
        ty: cy - (cy - v.ty) * (ns / v.s),
      };
    });
  }

  return (
    <div
      ref={stageRef}
      className="relative flex-1 min-h-[40vh] overflow-hidden touch-none"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !(e.buttons || e.pointerType === "touch")) return;
        setView((v) => ({
          ...v,
          tx: d.tx + (e.clientX - d.x),
          ty: d.ty + (e.clientY - d.y),
        }));
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
    >
      <div className="absolute right-2 bottom-2 z-10 flex flex-col gap-1.5">
        <button
          onClick={() => zoom(1.3)}
          aria-label="Povečaj"
          className="h-11 w-11 border-[1.5px] border-foreground bg-card text-xl leading-none"
        >
          +
        </button>
        <button
          onClick={() => zoom(1 / 1.3)}
          aria-label="Pomanjšaj"
          className="h-11 w-11 border-[1.5px] border-foreground bg-card text-xl leading-none"
        >
          −
        </button>
      </div>

      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})` }}
      >
        <div
          className="grid border-[2.5px] border-foreground bg-foreground"
          style={{
            gridTemplateColumns: `repeat(${g.cols}, ${CS}px)`,
            gap: `${GAP}px`,
          }}
        >
          {g.pat.map((row, r) =>
            row.map((ch, c) => {
              const k = cellKey(r, c);
              if (ch === "#") {
                const cl = g.clueAt[k];
                if (!cl) {
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-center bg-foreground font-serif text-base font-bold text-background"
                      style={{ height: CS }}
                    >
                      {r === 0 && c === 0 ? "5" : ""}
                    </div>
                  );
                }
                return (
                  <div
                    key={k}
                    className="flex flex-col justify-center gap-[1px] bg-muted px-[2px] py-[1px] text-[7.5px] font-bold leading-[1.05]"
                    style={{ height: CS }}
                  >
                    {(["H", "V"] as const).map((dir) => {
                      const idx = cl[dir];
                      if (idx === undefined) return null;
                      const e = g.entries[idx];
                      const isCur = state.cur?.i === e.i;
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => state.goto(e.i, 0)}
                          className="block w-full truncate text-left uppercase"
                          style={{ color: isCur ? `var(--${color})` : undefined }}
                          title={e.clue}
                        >
                          {dir === "H" ? "▶" : "▼"} {e.clue}
                        </button>
                      );
                    })}
                  </div>
                );
              }
              const active = state.isCellActive(r, c);
              const inWord = state.isCellInWord(r, c);
              const wrong = state.isCellWrong(r, c);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => state.pickCell(r, c)}
                  className={`flex items-center justify-center font-serif text-lg font-bold leading-none ${wrong ? "text-destructive" : ""}`}
                  style={{
                    height: CS,
                    backgroundColor: active
                      ? `var(--${color})`
                      : inWord
                        ? `var(--${color}-soft)`
                        : "var(--color-card)",
                    color: active ? "#fff" : undefined,
                  }}
                >
                  {state.grid[r][c]}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}
