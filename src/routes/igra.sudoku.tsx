import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GameFrame } from "@/components/GameFrame";
import { GameHeader } from "@/components/GameHeader";
import { GameActionBar } from "@/components/GameActionBar";
import { usePuzzleTitle } from "@/lib/game-presentation";
import { getPuzzleDate } from "@/lib/time";
import { dayFromUrl } from "@/lib/shelves";
import { AccessGate } from "@/components/billing/AccessGate";
import { boxOf, defaultSize, generateSudoku, type SudokuSize } from "@/lib/sudoku";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { SudokuIcon } from "@/components/icons/SudokuIcon";
import { Button } from "@/components/ui/button";
import { HintButton, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { ResultModal } from "@/components/ResultModal";
import { useCompletion } from "@/components/completion/GameCompletion";
import { GameFlowProvider } from "@/lib/game-flow";

export const Route = createFileRoute("/igra/sudoku")({
  validateSearch: (s: Record<string, unknown>): { d?: string } => ({
    d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sudoku — Top5ob5" },
      {
        name: "description",
        content:
          "Dnevni Sudoku 6 × 6 ali 9 × 9. Vsak dan ob 5.00 nova mreža, proti vikendu vse težja.",
      },
      { property: "og:title", content: "Sudoku — Top5ob5" },
      {
        property: "og:description",
        content: "Vsak dan nova mreža 6 × 6 ali 9 × 9 z eno samo rešitvijo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GatedPage,
});

function GatedPage() {
  const { d } = Route.useSearch();
  return (
    <AccessGate game="sudoku" date={d ?? getPuzzleDate()}>
      <SudokuPage />
    </AccessGate>
  );
}

const GAME = {
  key: "sudoku" as const,
  name: "Sudoku",
  shortHow:
    "Izpolni mrežo tako, da je vsaka številka natanko enkrat v vsaki vrstici, stolpcu in bloku.",
  tagline: "Ena rešitev, nič ugibanja.",
  color: "sudoku",
  emoji: "9",
  route: "/igra/sudoku",
};
const RULES = [
  "Vsaka številka se v vsaki vrstici, stolpcu in odebeljenem bloku pojavi natanko enkrat.",
  "Tapni polje, nato številko. Napačne številke se obarvajo rdeče. Z Opombami si zapišeš kandidate.",
  "Namig vpiše pravilno številko v izbrano ali prvo prazno polje. Vsaka mreža ima eno samo rešitev.",
];
interface Snap {
  vals: number[];
  notes: number[][];
}
interface Saved extends Snap {
  hints: number;
  start: number;
  end?: number;
}
function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
let audioCtx: AudioContext | null = null;
function tone(f: number, dur: number, vol: number, delay = 0) {
  try {
    audioCtx ??= new AudioContext();
    const c = audioCtx,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* audio optional */
  }
}
const empty = (n: number): Saved => ({
  vals: Array(n * n).fill(0),
  notes: Array.from({ length: n * n }, () => []),
  hints: 0,
  start: 0,
});

function SudokuPage() {
  const [date, setDate] = useState<string | null>(null);
  const [size, setSize] = useState<SudokuSize>(6);
  const title = usePuzzleTitle(GAME.key, date);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [st, setSt] = useState<Saved>(() => empty(6));
  const [hist, setHist] = useState<Snap[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [now, setNow] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [viewingSolution, setViewingSolution] = useState(false);
  const [savedComplete, setSavedComplete] = useState(false);
  const completionMeta = {
    key: GAME.key,
    name: GAME.name,
    color: GAME.color,
    daily: false,
    hideStreak: true,
    canViewSolution: true,
    icon: <SudokuIcon size={64} />,
  };
  const completion = useCompletion(completionMeta);
  const key = (d: string, n: number) => `t5:sudoku${n}:${d}`;

  function load(d: string, n: SudokuSize) {
    let s = empty(n);
    try {
      const raw = localStorage.getItem(key(d, n));
      if (raw) {
        const p = JSON.parse(raw) as Saved;
        if (Array.isArray(p.vals) && p.vals.length === n * n && Array.isArray(p.notes)) s = p;
      }
    } catch {
      /* optional */
    }
    setSt(s);
    setHist([]);
    setSel(null);
    setPencil(false);
    setViewingSolution(false);
    setSavedComplete(typeof s.end === "number");
    return s;
  }
  useEffect(() => {
    const d = dayFromUrl();
    setDate(d);
    let n = defaultSize(d);
    try {
      const pref = localStorage.getItem("t5:sudoku:size");
      if (pref === "6" || pref === "9") n = Number(pref) as SudokuSize;
    } catch {
      /* optional */
    }
    setSize(n);
    const s = load(d, n);
    if (typeof s.end === "number") setPlaying(true);
    setReady(true);
  }, []);
  const puzzle = useMemo(() => (date ? generateSudoku(date, size) : null), [date, size]);
  const n = size;
  useEffect(() => {
    if (!date || !ready || !st.start) return;
    try {
      localStorage.setItem(key(date, n), JSON.stringify(st));
    } catch {
      /* optional */
    }
  }, [st, date, n, ready]);
  const done = st.end !== undefined;
  useEffect(() => {
    if (!playing || done) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [playing, done]);

  function switchSize(next: SudokuSize) {
    if (!date || next === size) return;
    try {
      localStorage.setItem("t5:sudoku:size", String(next));
    } catch {
      /* optional */
    }
    setSize(next);
    const s = load(date, next);
    if (playing && !s.start) setSt({ ...s, start: Date.now() });
  }
  function play() {
    if (!ready) return;
    if (!st.start) setSt((s) => ({ ...s, start: Date.now() }));
    setNow(Date.now());
    setPlaying(true);
  }
  function commit(patch: Partial<Saved>) {
    if (!puzzle) return;
    setHist((h) => [...h, { vals: st.vals, notes: st.notes }]);
    const next = { ...st, ...patch };
    const solved = next.vals.every((v, i) => puzzle.giv[i] || v === puzzle.sol[i]);
    if (solved) {
      const end = Date.now();
      next.end = end;
      setSt(next);
      setSel(null);
      [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.35, 0.12, k * 0.12));
      setTimeout(
        () =>
          completion.finish({
            solved: true,
            gaveUp: false,
            totalMs: end - next.start,
            hintsUsed: next.hints,
            mistakes: 0,
            metric: { title: `${n} × ${n}` },
          }),
        900,
      );
      return;
    }
    setSt(next);
  }
  function num(v: number) {
    if (!puzzle || done || sel == null || puzzle.giv[sel]) return;
    if (pencil) {
      const notes = st.notes.map((a) => [...a]);
      const cur = notes[sel];
      notes[sel] = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v].sort((a, b) => a - b);
      return commit({ notes });
    }
    const vals = [...st.vals];
    vals[sel] = vals[sel] === v ? 0 : v;
    const notes = st.notes.map((a) => [...a]);
    notes[sel] = [];
    if (vals[sel] && vals[sel] !== puzzle.sol[sel]) tone(160, 0.2, 0.1);
    else if (vals[sel]) tone(660, 0.08, 0.06);
    commit({ vals, notes });
  }
  function erase() {
    if (!puzzle || done || sel == null || puzzle.giv[sel]) return;
    const vals = [...st.vals];
    vals[sel] = 0;
    const notes = st.notes.map((a) => [...a]);
    notes[sel] = [];
    commit({ vals, notes });
  }
  function undo() {
    const p = hist.at(-1);
    if (done || !p) return;
    setSt((s) => ({ ...s, ...p }));
    setHist((h) => h.slice(0, -1));
  }
  function hint() {
    if (!puzzle || done) return;
    const i =
      sel != null && !puzzle.giv[sel] && st.vals[sel] !== puzzle.sol[sel]
        ? sel
        : puzzle.sol.findIndex((v, j) => !puzzle.giv[j] && st.vals[j] !== v);
    if (i < 0) return;
    const vals = [...st.vals];
    vals[i] = puzzle.sol[i];
    const notes = st.notes.map((a) => [...a]);
    notes[i] = [];
    setSel(i);
    commit({ vals, notes, hints: st.hints + 1 });
  }
  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => {
      const d = Number(e.key);
      if (d >= 1 && d <= n) num(d);
      else if (e.key === "Backspace" || e.key === "Delete") erase();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const sizeToggle = (
    <div
      role="group"
      aria-label="Velikost mreže"
      className="mx-auto flex w-fit gap-1.5 rounded-[var(--r-btn)] border-[1.5px] border-foreground p-1"
    >
      {([6, 9] as SudokuSize[]).map((s) => (
        <Button
          variant="ghost"
          size="sm"
          key={s}
          onClick={() => switchSize(s)}
          aria-pressed={size === s}
          className={`rounded-[6px] px-4 py-1.5 text-[13px] font-bold tabular-nums ${size === s ? "bg-foreground text-background" : "text-foreground"}`}
        >
          {s}×{s}
        </Button>
      ))}
    </div>
  );
  const rules = showRules && (
    <GameRulesSheet
      game={GAME}
      icon={<SudokuIcon size={40} />}
      rules={RULES}
      startLabel={playing ? "Razumem" : "Igraj"}
      onClose={() => setShowRules(false)}
      onConfirm={() => {
        setShowRules(false);
        if (!playing) play();
      }}
    />
  );
  if (!playing) {
    const fact = [`${size} × ${size}`, puzzle?.level, size === 6 ? "~5 min" : "~12 min"]
      .filter(Boolean)
      .join(" · ");
    return (
      <>
        <GameWelcome
          game={GAME}
          date={date ?? getPuzzleDate()}
          icon={<SudokuIcon size={96} />}
          fact={fact}
          onPlay={play}
          onRules={() => setShowRules(true)}
        />
        <div className="fixed inset-x-0 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] z-10 flex justify-center">
          {sizeToggle}
        </div>
        {rules}
      </>
    );
  }

  const selV = puzzle && sel != null ? (puzzle.giv[sel] ? puzzle.sol[sel] : st.vals[sel]) : 0;
  const sr = sel != null ? Math.floor(sel / n) : -1,
    sc = sel != null ? sel % n : -1;
  return (
    <GameFlowProvider
      value={{ date: date ?? "", plays: {}, viewSolution: () => setViewingSolution(true) }}
    >
      <GameFrame
        accent="sudoku"
        header={
          <GameHeader
            name={GAME.name}
            icon={<SudokuIcon size={22} />}
            timer={fmt((st.end ?? now) - st.start)}
            onRules={() => setShowRules(true)}
            archiveDate={date && date < getPuzzleDate() ? date : null}
          />
        }
      >
        <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col gap-3.5 px-3 pb-[max(1.625rem,env(safe-area-inset-bottom))] pt-4">
          {title && <p className="game-puzzle-title">{title}</p>}
          {!done && sizeToggle}
          {puzzle && (
            <div
              role="grid"
              aria-label={`Sudoku ${n} × ${n}`}
              className={`grid overflow-hidden rounded-[6px] border-2 border-foreground ${done ? "sud-won" : ""}`}
              style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
            >
              {puzzle.sol.map((sol, i) => {
                const r = Math.floor(i / n),
                  c = i % n,
                  given = puzzle.giv[i],
                  v = given ? sol : st.vals[i],
                  wrong = !given && v && v !== sol;
                const peer =
                  sel != null &&
                  (r === sr ||
                    c === sc ||
                    boxOf(i, n, puzzle.br, puzzle.bc) === boxOf(sel, n, puzzle.br, puzzle.bc));
                const same = selV && v === selV;
                const bg = done
                  ? "var(--sudoku-soft)"
                  : i === sel
                    ? "var(--conn-yellow)"
                    : same
                      ? "color-mix(in oklab, var(--sudoku) 22%, var(--card))"
                      : peer
                        ? "var(--muted)"
                        : "var(--card)";
                const notes = st.notes[i] ?? [];
                return (
                  <button
                    key={i}
                    role="gridcell"
                    onClick={() => !done && setSel(i)}
                    aria-label={`Vrstica ${r + 1}, stolpec ${c + 1}${v ? `, ${v}` : ", prazno"}`}
                    className="relative -ml-px -mt-px grid aspect-square place-items-center transition-colors"
                    style={{
                      background: bg,
                      borderTop:
                        r % puzzle.br === 0 && r
                          ? "2px solid var(--foreground)"
                          : "1px solid var(--border)",
                      borderLeft:
                        c % puzzle.bc === 0 && c
                          ? "2px solid var(--foreground)"
                          : "1px solid var(--border)",
                      animationDelay: done ? `${(r + c) * 45}ms` : undefined,
                    }}
                  >
                    <span
                      className={`font-sans tabular-nums ${done ? "sud-pop" : ""}`}
                      style={{
                        fontSize: n === 9 ? 20 : 26,
                        fontWeight: given ? 700 : 500,
                        color: wrong
                          ? "var(--danger)"
                          : given
                            ? "var(--foreground)"
                            : "var(--midi)",
                        animationDelay: done ? `${(r + c) * 45}ms` : undefined,
                      }}
                    >
                      {v || ""}
                    </span>
                    {!v && notes.length > 0 && (
                      <span
                        className="absolute inset-0.5 grid grid-cols-3 text-center leading-[1.2] text-muted-foreground"
                        style={{ fontSize: n === 9 ? 8 : 10 }}
                      >
                        {Array.from({ length: n }, (_, j) => (
                          <span key={j}>{notes.includes(j + 1) ? j + 1 : ""}</span>
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {done ? (
            <div className="mt-2 text-center">
              <p className="text-sm text-muted-foreground">
                Rešeno · {fmt((st.end ?? now) - st.start)}
              </p>
              <Button
                className="mt-4"
                variant="outline"
                onClick={() => {
                  setViewingSolution(false);
                  setSavedComplete(true);
                }}
              >
                Poglej rezultat
              </Button>
              <div className="mt-4 flex justify-center">{sizeToggle}</div>
            </div>
          ) : (
            <>
              <GameActionBar>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { l: "Razveljavi", f: undo },
                    { l: "Briši", f: erase },
                    { l: "Opombe", f: () => setPencil((p) => !p), on: pencil },
                  ].map((b) => (
                    <Button
                      key={b.l}
                      variant="outline"
                      size="xl"
                      onClick={b.f}
                      aria-pressed={b.on}
                      className={`${ACTION_BTN_OUTLINE} ${b.on ? "bg-foreground text-background hover:bg-foreground hover:text-background" : ""}`}
                    >
                      {b.l}
                    </Button>
                  ))}
                  <HintButton onUse={hint} />
                </div>
                <div className="mt-2 flex gap-1.5">
                  {puzzle &&
                    Array.from({ length: n }, (_, j) => {
                      const v = j + 1,
                        left = puzzle.sol.filter(
                          (s, i) => s === v && !(puzzle.giv[i] || st.vals[i] === v),
                        ).length;
                      return (
                        <Button
                          variant="secondary"
                          key={v}
                          onClick={() => num(v)}
                          className="flex h-12 min-w-0 gap-0 px-0 flex-1 flex-col items-center justify-center rounded-[10px] bg-muted active:opacity-60"
                        >
                          <span className="font-sans text-[22px] font-bold leading-none">{v}</span>
                          <span className="mt-0.5 text-[11px] text-muted-foreground">{left}</span>
                        </Button>
                      );
                    })}
                </div>
              </GameActionBar>
            </>
          )}
        </div>
        {rules}
      </GameFrame>
      {completion.node}
      {savedComplete && !viewingSolution && (
        <ResultModal
          meta={completionMeta}
          quiet
          result={{
            solved: true,
            gaveUp: false,
            totalMs: (st.end ?? st.start) - st.start,
            hintsUsed: st.hints,
            mistakes: 0,
            metric: { title: `${n} × ${n}` },
          }}
          onClose={() => setViewingSolution(true)}
        />
      )}
    </GameFlowProvider>
  );
}
