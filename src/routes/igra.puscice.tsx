import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { GameFrame } from "@/components/GameFrame";
import { GameHeader } from "@/components/GameHeader";
import { GameActionBar } from "@/components/GameActionBar";
import { usePuzzleTitle } from "@/lib/game-presentation";
import { getPuzzleDate } from "@/lib/time";
import { dayFromUrl } from "@/lib/shelves";
import { AccessGate } from "@/components/billing/AccessGate";
import {
  blocker,
  firstFree,
  generatePuscice,
  head,
  PC_N,
  type Arrow,
  type Cell,
} from "@/lib/puscice";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { PusciceIcon } from "@/components/icons/PusciceIcon";
import { Button } from "@/components/ui/button";
import { HintButton, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { ResultModal } from "@/components/ResultModal";
import { useCompletion } from "@/components/completion/GameCompletion";
import { GameFlowProvider } from "@/lib/game-flow";

export const Route = createFileRoute("/igra/puscice")({
  validateSearch: (s: Record<string, unknown>): { d?: string } => ({
    d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Puščice — Top5ob5" },
      {
        name: "description",
        content:
          "Dnevna logična uganka: 18 × 18 polj prepletenih puščic. Izprazni ploščo v pravem vrstnem redu.",
      },
      { property: "og:title", content: "Puščice — Top5ob5" },
      {
        property: "og:description",
        content:
          "Vsak dan nova plošča prepletenih puščic. Vse imajo pot ven, a samo v pravem vrstnem redu.",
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
    <AccessGate game="puscice" date={d ?? getPuzzleDate()}>
      <PuscicePage />
    </AccessGate>
  );
}

const GAME = {
  key: "puscice" as const,
  name: "Puščice",
  shortHow:
    "Vsak dan ena nova plošča: 18 × 18 polj in več kot petdeset gosto prepletenih puščic. Vse imajo pot ven, a samo v pravem vrstnem redu.",
  tagline: "Vse imajo pot ven.",
  color: "puscice",
  emoji: "➜",
  route: "/igra/puscice",
};
const RULES = [
  "Tapni katerikoli del puščice. Odpelje se v smer, kamor kaže konica.",
  "Če ji pot zapira druga puščica, se odbije nazaj. Življenj ni, štejejo se samo napake.",
  "Izprazni ploščo. Namig obarva puščico, ki ima prosto pot.",
];
interface Saved {
  out: number[];
  mist: number;
  hints: number;
  start: number;
  end?: number;
}
const G = 600 / PC_N,
  SW = G * 0.26;
const P = (c: Cell): Cell => [(c[0] + 0.5) * G, (c[1] + 0.5) * G];
const pd = (pts: Cell[]) =>
  pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
const tip = (pts: Cell[], d: Cell) => {
  const h = pts[pts.length - 1],
    s = G * 0.32,
    b: Cell = [h[0] - d[0] * s, h[1] - d[1] * s];
  return pd([[b[0] - d[1] * s, b[1] + d[0] * s], h, [b[0] + d[1] * s, b[1] - d[0] * s]]);
};
const plen = (p: Cell[]) =>
  p.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
function slice(pts: Cell[], a: number, b: number): Cell[] {
  const r: Cell[] = [];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1],
      q = pts[i],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 0 && d + l >= a && d <= b) {
      const lo = Math.max(0, (a - d) / l),
        hi = Math.min(1, (b - d) / l);
      if (lo <= hi) {
        r.push([p[0] + (q[0] - p[0]) * lo, p[1] + (q[1] - p[1]) * lo]);
        r.push([p[0] + (q[0] - p[0]) * hi, p[1] + (q[1] - p[1]) * hi]);
      }
    }
    d += l;
    if (d > b) break;
  }
  return r;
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

const FLY_BASE_MS = 200,
  FLY_PER_CELL_MS = 10,
  FLY_MAX_MS = 420,
  BUMP_MS = 280;

function PuscicePage() {
  const [date, setDate] = useState<string | null>(null);
  const title = usePuzzleTitle(GAME.key, date);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [out, setOut] = useState<number[]>([]);
  const [mist, setMist] = useState(0);
  const [hints, setHints] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState<number | undefined>();
  const [now, setNow] = useState(0);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [hintId, setHintId] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [viewingSolution, setViewingSolution] = useState(false);
  const [savedComplete, setSavedComplete] = useState(false);
  const [, force] = useState(0);
  const flying = useRef(new Map<number, { a: Arrow; t0: number; dur: number }>());
  const outRef = useRef<number[]>([]);
  const looping = useRef(false);
  const bump = useRef<{ id: number; bid: number; cell: Cell; t0: number } | null>(null);
  const completionMeta = {
    key: GAME.key,
    name: GAME.name,
    color: GAME.color,
    daily: false,
    hideStreak: true,
    canViewSolution: true,
    icon: <PusciceIcon size={64} />,
  };
  const completion = useCompletion(completionMeta);

  useEffect(() => {
    const day = dayFromUrl();
    setDate(day);
    try {
      const raw = localStorage.getItem(`t5:puscice:${day}`);
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        if (Array.isArray(s.out) && Number.isFinite(s.start)) {
          outRef.current = s.out;
          setOut(s.out);
          setMist(s.mist || 0);
          setHints(s.hints || 0);
          setStart(s.start);
          setEnd(s.end);
          if (typeof s.end === "number") {
            setPlaying(true);
            setSavedComplete(true);
          }
        }
      }
    } catch {
      /* optional */
    }
    setReady(true);
  }, []);
  const puzzle = useMemo(() => (date ? generatePuscice(date) : null), [date]);
  const all = puzzle?.arrows ?? [];
  const arrows = useMemo(() => {
    const s = new Set(out);
    return all.filter((a) => !s.has(a.id));
  }, [all, out]);
  const done = end !== undefined;

  useEffect(() => {
    if (!date || !start || !ready) return;
    try {
      localStorage.setItem(
        `t5:puscice:${date}`,
        JSON.stringify({ out, mist, hints, start, end } satisfies Saved),
      );
    } catch {
      /* optional */
    }
  }, [out, mist, hints, start, end, date, ready]);
  useEffect(() => {
    if (!playing || done) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [playing, done]);

  // One shared animation loop; arrows fly concurrently so taps never wait for each other.
  function ensureLoop() {
    if (looping.current) return;
    looping.current = true;
    const step = () => {
      const now = performance.now();
      const b = bump.current;
      if (b && now - b.t0 >= BUMP_MS) bump.current = null;
      for (const [id, f] of flying.current) if (now - f.t0 >= f.dur) flying.current.delete(id);
      force((n) => n + 1);
      if (flying.current.size || bump.current) requestAnimationFrame(step);
      else looping.current = false;
    };
    requestAnimationFrame(step);
  }
  function play() {
    if (!ready) return;
    if (!start) setStart(Date.now());
    setNow(Date.now());
    setPlaying(true);
  }
  function tap(a: Arrow) {
    if (done || flying.current.has(a.id) || outRef.current.includes(a.id)) return;
    const gone = new Set(outRef.current);
    const live = all.filter((x) => !gone.has(x.id));
    const b = blocker(a, live);
    if (b) {
      bump.current = { id: a.id, bid: b.id, cell: b.cell, t0: performance.now() };
      setMist((m) => m + 1);
      setHintId(null);
      setMsg({ t: "Pot je zaprta. Poskusi drugo puščico.", bad: true });
      tone(196, 0.18, 0.07);
      navigator.vibrate?.(40);
      return ensureLoop();
    }
    const dur = Math.min(FLY_MAX_MS, FLY_BASE_MS + a.cells.length * FLY_PER_CELL_MS);
    flying.current.set(a.id, { a, t0: performance.now(), dur });
    if (bump.current?.id === a.id) bump.current = null;
    outRef.current = [...outRef.current, a.id];
    setOut(outRef.current);
    setHintId((h) => (h === a.id ? null : h));
    const left = live.length - 1;
    tone(660 + (60 - Math.min(60, left)) * 9, 0.14, 0.05);
    setMsg({
      t:
        left > 1
          ? "Lepo. Katera je naslednja?"
          : left
            ? "Še zadnja. Pot je prosta."
            : "Plošča je prazna!",
    });
    ensureLoop();
    if (!left) {
      const fin = Date.now();
      window.setTimeout(() => {
        setEnd(fin);
        [523, 659, 784, 1046.5].forEach((f, i) => tone(f, 0.5, 0.1, i * 0.1));
        navigator.vibrate?.([30, 40, 120]);
        completion.finish({
          solved: true,
          gaveUp: false,
          totalMs: fin - start,
          hintsUsed: hints,
          mistakes: mist,
        });
      }, dur);
    }
  }
  function hint() {
    if (done) return;
    const f = firstFree(arrows);
    if (!f) return;
    setHintId(f.id);
    setHints((h) => h + 1);
    setMsg({ t: "Obarvana puščica ima prosto pot." });
  }
  function restart() {
    if (done) return;
    flying.current.clear();
    bump.current = null;
    outRef.current = [];
    setOut([]);
    setMist(0);
    setHints(0);
    setHintId(null);
    setMsg(null);
    setStart(Date.now());
  }

  const rules = showRules && (
    <GameRulesSheet
      game={GAME}
      icon={<PusciceIcon size={40} />}
      rules={RULES}
      startLabel={playing ? "Razumem" : "Igraj"}
      onClose={() => setShowRules(false)}
      onConfirm={() => {
        setShowRules(false);
        if (!playing) play();
      }}
    />
  );
  if (!playing)
    return (
      <>
        <GameWelcome
          game={GAME}
          date={date ?? getPuzzleDate()}
          fact={
            puzzle
              ? `18 × 18 · ${puzzle.arrows.length} puščic · ${puzzle.difficulty.label}`
              : "18 × 18 · ~8 min"
          }
          icon={<PusciceIcon size={96} />}
          onPlay={play}
          onRules={() => setShowRules(true)}
        />
        {rules}
      </>
    );

  const t = performance.now(),
    B = bump.current,
    total = all.length,
    outN = total - arrows.length;
  const kids: React.ReactNode[] = [];
  for (let i = 0; i < PC_N * PC_N; i++) {
    const [cx, cy] = P([i % PC_N, Math.floor(i / PC_N)]);
    kids.push(<circle key={"d" + i} cx={cx} cy={cy} r={2} fill="currentColor" opacity={0.16} />);
  }
  if (B) {
    const blk = arrows.find((a) => a.id === B.id);
    if (blk)
      kids.push(
        <path
          key="guide"
          d={pd([P(blk.cells[blk.cells.length - 1]), P(B.cell)])}
          stroke="var(--error, var(--destructive))"
          strokeWidth={2}
          strokeDasharray="5 7"
          opacity={0.6}
          fill="none"
        />,
      );
  }
  const drawn = [...arrows, ...[...flying.current.values()].map((f) => f.a)];
  for (const a of drawn) {
    let pts = a.cells.map(P);
    const d = head(a);
    let col = "currentColor";
    let tr: string | undefined;
    let cls: string | undefined;
    const A = flying.current.get(a.id);
    if (A) {
      const p = Math.min(1, (t - A.t0) / A.dur),
        e = p * p * (3 - 2 * p),
        len = plen(pts),
        trav = len + 700,
        h = pts[pts.length - 1];
      pts = slice([...pts, [h[0] + d[0] * trav, h[1] + d[1] * trav]], trav * e, len + trav * e);
      col = "var(--puscice)";
    }
    if (B && (B.id === a.id || B.bid === a.id)) {
      col = "var(--error, var(--destructive))";
      if (B.id === a.id) {
        const amt = Math.sin(Math.min(1, (t - B.t0) / BUMP_MS) * Math.PI) * 9;
        tr = `translate(${d[0] * amt},${d[1] * amt})`;
      }
    }
    if (hintId === a.id) {
      col = "var(--puscice)";
      cls = "pc-hint";
    }
    if (pts.length < 2) continue;
    const dir = d[0] > 0 ? "desno" : d[0] < 0 ? "levo" : d[1] > 0 ? "dol" : "gor";
    kids.push(
      <g
        key={"a" + a.id}
        transform={tr}
        onClick={A ? undefined : () => tap(a)}
        role="button"
        aria-label={`Puščica, smer ${dir}`}
        className={cls}
        style={{ color: col, cursor: "pointer" }}
      >
        <path
          d={pd(a.cells.map(P))}
          fill="none"
          stroke="transparent"
          strokeWidth={G * 0.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pointerEvents: A ? "none" : "stroke" }}
        />
        <path
          d={pd(pts)}
          fill="none"
          stroke="currentColor"
          strokeWidth={SW}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
        <path
          d={tip(pts, d)}
          fill="none"
          stroke="currentColor"
          strokeWidth={SW}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      </g>,
    );
  }
  const result = {
    solved: true,
    gaveUp: false,
    totalMs: (end ?? start) - start,
    hintsUsed: hints,
    mistakes: mist,
  };

  return (
    <GameFlowProvider
      value={{ date: date ?? "", plays: {}, viewSolution: () => setViewingSolution(true) }}
    >
      <GameFrame
        accent="puscice"
        header={
          <GameHeader
            name={GAME.name}
            icon={<PusciceIcon size={22} />}
            timer={fmt((end ?? now) - start)}
            onRules={() => setShowRules(true)}
            archiveDate={date && date < getPuzzleDate() ? date : null}
          />
        }
      >
        <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col gap-3 px-4 pt-4 pb-[max(1.875rem,env(safe-area-inset-bottom))]">
          {title && <p className="game-puzzle-title">{title}</p>}
          <div className="flex flex-wrap gap-2 items-baseline justify-between text-[13px]">
            <span
              aria-live="polite"
              style={{
                color: msg?.bad
                  ? "var(--error, var(--destructive))"
                  : msg
                    ? "var(--puscice)"
                    : undefined,
              }}
              className={msg ? "font-bold" : "text-muted-foreground"}
            >
              {done ? "Razpleteno." : (msg?.t ?? "Tapni puščico, ki ima prosto pot.")}
            </span>
            <span className="font-bold tabular-nums">
              {outN} / {total}
            </span>
          </div>
          <div className="h-[3px] overflow-hidden rounded-[2px] bg-border">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${total ? Math.round((outN / total) * 100) : 0}%`,
                backgroundColor: "var(--puscice)",
              }}
            />
          </div>
          <div
            className={`aspect-square w-full select-none overflow-hidden rounded-[8px] border-[2.5px] border-foreground bg-card ${done ? "pc-won" : ""}`}
          >
            <svg
              viewBox="0 0 600 600"
              className="block h-full w-full"
              style={{ touchAction: "manipulation" }}
            >
              {kids}
            </svg>
          </div>
          <div className="flex justify-center gap-[18px] text-[13px] text-muted-foreground">
            <span>
              Napake: <b className="tabular-nums text-foreground">{mist}</b>
            </span>
            <span>
              Namigi: <b className="tabular-nums text-foreground">{hints}</b>
            </span>
          </div>
          {done ? (
            <div className="text-center">
              <Button
                variant="outline"
                onClick={() => {
                  setViewingSolution(false);
                  setSavedComplete(true);
                }}
              >
                Poglej rezultat
              </Button>
            </div>
          ) : (
            <GameActionBar>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="xl"
                  className={`flex-1 ${ACTION_BTN_OUTLINE}`}
                  onClick={restart}
                >
                  Začni znova
                </Button>
                <HintButton className="flex-1" onUse={hint} />
              </div>
            </GameActionBar>
          )}
        </div>
        {rules}
      </GameFrame>
      {completion.node}
      {savedComplete && !viewingSolution && (
        <ResultModal
          meta={completionMeta}
          quiet
          result={result}
          onClose={() => setViewingSolution(true)}
        />
      )}
    </GameFlowProvider>
  );
}
