import { useCallback, useEffect, useRef, useState } from "react";
import { cellKey } from "@/lib/crossword/engine";
import { useBoardScale } from "@/lib/use-board-scale";
import type { CrosswordState } from "@/lib/crossword/use-crossword";

const GAP = 1;

/** Skandinavka: v mreži samo puščice, besedilo namiga je v spodnji vrstici. */
export function SkandiGrid({ state, color }: { state: CrosswordState; color: string }) {
  const { g } = state;
  const bs = useBoardScale();
  const CS = 42;
  const stageRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ s: 1, tx: 0, ty: 0 });
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const moved = useRef(false);
  const gridRef = useRef(state.grid);
  gridRef.current = state.grid;

  const gw = g.cols * CS + (g.cols - 1) * GAP;
  const gh = g.rows * CS + (g.rows - 1) * GAP;

  /** Umeri pogled na dani pravokotnik v mrežnih koordinatah (px pri s=1). */
  const focus = useCallback((x: number, y: number, w: number, h: number, maxScale: number) => {
    const el = stageRef.current;
    if (!el) return;
    const pad = 12;
    const s = Math.max(
      0.3,
      Math.min((el.clientWidth - pad * 2) / w, (el.clientHeight - pad * 2) / h, maxScale),
    );
    setView({
      s,
      tx: (el.clientWidth - w * s) / 2 - x * s,
      ty: (el.clientHeight - h * s) / 2 - y * s,
    });
  }, []);

  const fitAll = useCallback(() => focus(0, 0, gw, gh, 1.5 * bs), [focus, gw, gh, bs]);

  // Na začetku (in ko ni izbranega gesla) prikaži celotno križanko.
  const curKey = state.cur ? state.cur.i : -1;
  useEffect(() => {
    if (curKey < 0) {
      fitAll();
      return;
    }
    const e = g.entries[curKey];
    // Geslo je izpolnjeno — pokaži celotno križanko.
    if (e.cells.every(([r, c]) => gridRef.current[r]?.[c])) {
      fitAll();
      return;
    }
    const rs = Math.min(...e.cells.map(([r]) => r));
    const cs = Math.min(...e.cells.map(([, c]) => c));
    const re = Math.max(...e.cells.map(([r]) => r));
    const ce = Math.max(...e.cells.map(([, c]) => c));
    // Vključi tudi polje z namigom (puščico) pred geslom.
    const r0 = e.dir === "V" ? Math.max(0, rs - 1) : rs;
    const c0 = e.dir === "H" ? Math.max(0, cs - 1) : cs;
    const x = c0 * (CS + GAP);
    const y = r0 * (CS + GAP);
    const w = (ce - c0 + 1) * (CS + GAP);
    const h = (re - r0 + 1) * (CS + GAP);
    focus(x, y, w, h, 1.9);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curKey, g, focus, fitAll]);

  // Po rešitvi nazaj na celotno križanko.
  useEffect(() => {
    if (state.done) fitAll();
  }, [state.done, fitAll]);

  function zoom(f: number) {
    const el = stageRef.current;
    if (!el) return;
    setView((v) => {
      const ns = Math.max(0.3, Math.min(2.6, v.s * f));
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
      className="relative flex-1 min-h-[160px] overflow-hidden touch-none"
      onPointerDown={(e) => {
        moved.current = false;
        drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !(e.buttons || e.pointerType === "touch")) return;
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) moved.current = true;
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
          className="h-10 w-10 border border-border bg-card text-lg leading-none text-muted-foreground shadow-sm active:bg-muted"
          style={{ borderRadius: "var(--r-sm)" }}
        >
          +
        </button>
        <button
          onClick={fitAll}
          aria-label="Cela križanka"
          className="h-10 w-10 border border-border bg-card text-base leading-none text-muted-foreground shadow-sm active:bg-muted"
          style={{ borderRadius: "var(--r-sm)" }}
        >
          ⤢
        </button>
      </div>

      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`,
          transition: drag.current ? "none" : "transform 320ms ease",
        }}
      >
        <div
          className="grid overflow-hidden rounded-[8px] border border-foreground bg-border"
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
                      className="bg-muted"
                      style={{
                        height: CS,
                        backgroundImage:
                          "repeating-linear-gradient(45deg, var(--color-border) 0 2px, transparent 2px 6px)",
                      }}
                    />
                  );
                }
                return (
                  <div
                    key={k}
                    className="flex flex-col items-center justify-center gap-[2px] bg-muted"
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
                          onClick={() => !moved.current && state.goto(e.i, 0)}
                          aria-label={e.clue}
                          title={e.clue}
                          className="block text-[13px] leading-none"
                          style={{
                            color: isCur ? `var(--${color})` : "var(--color-muted-foreground)",
                          }}
                        >
                          {dir === "H" ? "▶" : "▼"}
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
                  onClick={() => !moved.current && state.pickCell(r, c)}
                  className={`flex items-center justify-center font-sans font-extrabold uppercase text-lg leading-none focus-visible:outline-none ${wrong ? "text-destructive" : ""}`}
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
