import { useEffect, useRef, useState } from "react";

const SIZE = 4;
const TOTAL = SIZE * SIZE;
// checkpoints: 1 at [0,0]=0, 2 at [1,0]=4, 3 at [3,0]=12
const CHECKS: Record<number, number> = { 0: 1, 4: 2, 12: 3 };

export function PlaninkaDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const [path, setPath] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const drawingRef = useRef(false);
  const pathRef = useRef(path);
  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  const CELL = 56,
    GAP = 3,
    STEP = CELL + GAP;
  const BOARD = SIZE * CELL + (SIZE - 1) * GAP;

  function center(cell: number): [number, number] {
    const r = Math.floor(cell / SIZE),
      c = cell % SIZE;
    return [c * STEP + CELL / 2, r * STEP + CELL / 2];
  }
  function adjacent(a: number, b: number) {
    const [r1, c1] = [Math.floor(a / SIZE), a % SIZE];
    const [r2, c2] = [Math.floor(b / SIZE), b % SIZE];
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  }
  function cellFromPoint(x: number, y: number): number | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const t = el?.closest<HTMLElement>("[data-pdemo]");
    if (!t) return null;
    return parseInt(t.dataset.pdemo!, 10);
  }

  function extend(cell: number) {
    if (solved) return;
    const p = pathRef.current;
    if (p.length === 0) {
      if (cell !== 0) {
        setMsg("Začni pri točki 1.");
        return;
      }
      setMsg(null);
      setPath([0]);
      return;
    }
    const last = p[p.length - 1];
    if (cell === last) return;
    if (p.length >= 2 && cell === p[p.length - 2]) {
      setPath(p.slice(0, -1));
      return;
    }
    if (!adjacent(last, cell)) {
      setMsg("Pot lahko nadaljuješ le v sosednje polje.");
      return;
    }
    if (p.includes(cell)) return;
    // enforce checkpoint order
    if (CHECKS[cell]) {
      const visitedChecks = p
        .filter((c) => CHECKS[c])
        .map((c) => CHECKS[c])
        .sort();
      const nextExpected = visitedChecks.length + 1;
      if (CHECKS[cell] !== nextExpected) {
        setMsg("Kontrolne točke obišči po vrsti.");
        return;
      }
    }
    setMsg(null);
    const next = [...p, cell];
    setPath(next);
    if (next.length === TOTAL) {
      // ensure all checkpoints hit
      const visited = next.filter((c) => CHECKS[c]).length;
      if (visited === Object.keys(CHECKS).length) {
        setSolved(true);
        setMsg("Pot osvojena!");
        onSolved();
      }
    }
  }

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drawingRef.current) return;
      const c = cellFromPoint(e.clientX, e.clientY);
      if (c !== null) extend(c);
    }
    function onUp() {
      drawingRef.current = false;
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
    if (c !== null) extend(c);
  }

  function reset() {
    setPath([]);
    setMsg(null);
  }

  const pts = path.map((c) => center(c).join(",")).join(" ");

  return (
    <div>
      <div className="flex justify-center">
        <div
          className="relative touch-none select-none rounded-[var(--r-card)] bg-muted"
          style={{ width: BOARD, height: BOARD }}
          onPointerDown={onDown}
        >
          <svg width={BOARD} height={BOARD} className="pointer-events-none absolute inset-0">
            {path.length > 1 && (
              <polyline
                points={pts}
                fill="none"
                stroke={color}
                strokeWidth={CELL * 0.45}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={solved ? 0.65 : 0.4}
              />
            )}
          </svg>
          {Array.from({ length: TOTAL }).map((_, i) => {
            const r = Math.floor(i / SIZE),
              c = i % SIZE;
            const inPath = path.includes(i);
            const check = CHECKS[i];
            return (
              <div
                key={i}
                data-pdemo={i}
                className="absolute grid place-items-center rounded-[var(--r-cell)] border"
                style={{
                  left: c * STEP,
                  top: r * STEP,
                  width: CELL,
                  height: CELL,
                  background: inPath
                    ? `color-mix(in oklab, ${color} 18%, var(--card))`
                    : "var(--card)",
                  borderColor: inPath ? color : "var(--border)",
                }}
              >
                {check && (
                  <div
                    className="grid size-7 place-items-center text-xs font-extrabold text-white"
                    style={{ backgroundColor: color, borderRadius: "999px" }}
                  >
                    {check}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div
        className="mt-3 min-h-[1.25rem] text-center text-xs text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {msg ??
          (path.length === 0
            ? "Začni pri točki 1 in obišči vsako polje."
            : `${path.length} / ${TOTAL}`)}
      </div>
      {!solved && path.length > 0 && (
        <button
          onClick={reset}
          className="mt-1 mx-auto block text-[10px] font-bold uppercase tracking-widest text-muted-foreground underline"
        >
          Ponastavi pot
        </button>
      )}
    </div>
  );
}
