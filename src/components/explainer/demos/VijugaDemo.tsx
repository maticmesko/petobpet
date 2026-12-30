import { useEffect, useRef, useState } from "react";

const GRID = ["M", "U", "L", "R", "E", "C", "T", "O", "A"];
const COLS = 3;
const TARGET = "MUCA";
const TARGET_CELLS = [0, 1, 5, 8]; // M[0,0] U[0,1] C[1,2] A[2,2]

export function VijugaDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const [drag, setDrag] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dragRef = useRef(drag);
  const drawingRef = useRef(false);
  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  const CELL = 68,
    GAP = 4,
    STEP = CELL + GAP;
  const BOARD = 3 * CELL + 2 * GAP;

  function center(cell: number): [number, number] {
    const r = Math.floor(cell / COLS),
      c = cell % COLS;
    return [c * STEP + CELL / 2, r * STEP + CELL / 2];
  }

  function adjacent(a: number, b: number) {
    const [r1, c1] = [Math.floor(a / COLS), a % COLS];
    const [r2, c2] = [Math.floor(b / COLS), b % COLS];
    return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2)) === 1;
  }

  function extend(cell: number) {
    if (solved) return;
    const p = dragRef.current;
    if (p.length === 0) {
      setDrag([cell]);
      return;
    }
    const last = p[p.length - 1];
    if (cell === last) return;
    if (p.length >= 2 && cell === p[p.length - 2]) {
      setDrag(p.slice(0, -1));
      return;
    }
    if (!adjacent(last, cell)) return;
    if (p.includes(cell)) return;
    setDrag([...p, cell]);
  }

  function cellFromPoint(x: number, y: number): number | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const t = el?.closest<HTMLElement>("[data-vdemo]");
    if (!t) return null;
    return parseInt(t.dataset.vdemo!, 10);
  }

  function commit() {
    const p = dragRef.current;
    if (p.length < 2) {
      setDrag([]);
      return;
    }
    const str = p.map((c) => GRID[c]).join("");
    if (str === TARGET && [...p].sort().join(",") === [...TARGET_CELLS].sort().join(",")) {
      setSolved(true);
      setMsg("Lepo zavito!");
      onSolved();
    } else {
      setMsg("Ta sled še ne sestavi besede. Poskusi znova.");
      setDrag([]);
    }
  }

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drawingRef.current) return;
      const c = cellFromPoint(e.clientX, e.clientY);
      if (c !== null) extend(c);
    }
    function onUp() {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      commit();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);

  function onDown(e: React.PointerEvent) {
    if (solved) return;
    e.preventDefault();
    drawingRef.current = true;
    const c = cellFromPoint(e.clientX, e.clientY);
    if (c !== null) {
      setMsg(null);
      extend(c);
    }
  }

  const dragPoints = drag.map((c) => center(c).join(",")).join(" ");
  const currentWord = drag.map((c) => GRID[c]).join("");

  return (
    <div>
      <div className="flex justify-center">
        <div
          className="relative touch-none select-none rounded-[var(--r-card)] bg-muted"
          style={{ width: BOARD, height: BOARD }}
          onPointerDown={onDown}
        >
          <svg width={BOARD} height={BOARD} className="pointer-events-none absolute inset-0">
            {drag.length > 1 && (
              <polyline
                points={dragPoints}
                fill="none"
                stroke={color}
                strokeWidth={CELL * 0.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={solved ? 0.55 : 0.35}
              />
            )}
          </svg>
          {GRID.map((ch, i) => {
            const r = Math.floor(i / COLS),
              c = i % COLS;
            const inDrag = drag.includes(i);
            return (
              <div
                key={i}
                data-vdemo={i}
                className="absolute grid place-items-center rounded-[var(--r-cell)] border font-extrabold"
                style={{
                  left: c * STEP,
                  top: r * STEP,
                  width: CELL,
                  height: CELL,
                  fontSize: CELL * 0.42,
                  background: inDrag ? "hsl(220 15% 20%)" : "var(--card)",
                  borderColor: inDrag ? color : "var(--border)",
                  color: inDrag ? "white" : "var(--foreground)",
                }}
              >
                <span className="pointer-events-none">{ch}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 min-h-[1.5rem] text-center" role="status" aria-live="polite">
        {solved ? (
          <span className="text-base font-extrabold tracking-widest" style={{ color }}>
            {TARGET} ✓
          </span>
        ) : drag.length > 0 ? (
          <span className="text-base font-extrabold tracking-widest text-foreground">
            {currentWord}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Povleci od M do A.</span>
        )}
      </div>
      {msg && !solved && <div className="text-center text-xs text-muted-foreground">{msg}</div>}
      {solved && <div className="text-center text-xs text-muted-foreground">Lepo zavito!</div>}
    </div>
  );
}
