import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GameFrame } from "@/components/GameFrame";
import { GameHeader } from "@/components/GameHeader";
import { GameActionBar } from "@/components/GameActionBar";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { HintButton, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";
import { MozaikIcon } from "@/components/icons/MozaikIcon";
import { useCompletion } from "@/components/completion/GameCompletion";
import { Button } from "@/components/ui/button";
import { GameFlowProvider } from "@/lib/game-flow";
import { usePuzzleTitle } from "@/lib/game-presentation";
import {
  generateMozaik,
  hintPair,
  initialState,
  layerName,
  layersLeft,
  linksLabel,
  tapTile,
  tileName,
  tileSvg,
  MZ_COLS,
  MZ_N,
  MZ_ROWS,
  type Move,
  type MozaikState,
} from "@/lib/mozaik";
import { dayFromUrl } from "@/lib/shelves";
import { AccessGate } from "@/components/billing/AccessGate";
import { getPuzzleDate } from "@/lib/time";

export const Route = createFileRoute("/igra/mozaik")({
  validateSearch: (s: Record<string, unknown>): { d?: string } => ({
    d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mozaik — Top5ob5" },
      {
        name: "description",
        content:
          "Dnevni Mozaik: 30 ploščic iz plasti. Odstranjuj enake plasti in zgradi čim daljšo verigo.",
      },
      { property: "og:title", content: "Mozaik — Top5ob5" },
      {
        property: "og:description",
        content: "Vsak dan nov mozaik. Odstrani enake plasti in gradi verigo.",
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
    <AccessGate game="mozaik" date={d ?? getPuzzleDate()}>
      <MozaikPage />
    </AccessGate>
  );
}

const GAME = {
  key: "mozaik" as const,
  name: "Mozaik",
  shortHow: "Odstranjuj enake plasti in gradi verigo.",
  tagline: "Enake plasti izginejo.",
  color: "mozaik",
  emoji: "◆",
  route: "/igra/mozaik",
};
const RULES = [
  "Vsaka ploščica je iz plasti. Izberi eno, nato drugo s povsem enako plastjo: isti vzorec v isti barvi. Skupna plast izgine z obeh.",
  "Naslednja poteza se mora ujemati s pravkar izbrano ploščico. Tako gradiš verigo. Izbira brez ujemanja jo prekine.",
  "Veriga se konča tudi, ko ploščico popolnoma izprazniš. Ploščici nista nujno sosednji.",
];
/** Glina pod plastmi je v obeh temah svetla, sicer temni vzorci v temnem načinu izginejo. */
const TILE = "#F1EADF";
const START_MSG = "Izberi ploščico, nato drugo z enako plastjo.";

interface Saved {
  st: MozaikState;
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

/** Shranjeno stanje velja samo, če pripada isti plošči. */
function readSaved(day: string): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(`t5:mozaik:${day}`) ?? "null") as Saved | null;
    if (
      !s ||
      !Number.isFinite(s.start) ||
      !Array.isArray(s.st?.tiles) ||
      s.st.tiles.length !== MZ_N ||
      !Array.isArray(s.st.moves)
    )
      return null;
    return s;
  } catch {
    return null;
  }
}

const center = (i: number) => `${(i % MZ_COLS) + 0.5} ${Math.floor(i / MZ_COLS) + 0.5}`;
const trail = (moves: Move[]) => moves.map((m) => `M${center(m.a)}L${center(m.b)}`).join("");

function toResult(s: Saved): ResultInfo {
  const all = s.st.moves.length;
  return {
    solved: true,
    gaveUp: false,
    totalMs: (s.end ?? s.start) - s.start,
    hintsUsed: s.hints,
    mistakes: s.st.broken,
    metric: {
      title: String(s.st.best),
      body:
        s.st.best === all
          ? "Cel mozaik v eni sami neprekinjeni verigi."
          : `Najdaljša veriga: ${linksLabel(s.st.best)} od ${all}.`,
    },
  };
}

function MozaikPage() {
  const [date, setDate] = useState<string | null>(null);
  const title = usePuzzleTitle(GAME.key, date);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [msg, setMsg] = useState(START_MSG);
  const [hinted, setHinted] = useState<number[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [viewingBoard, setViewingBoard] = useState(false);
  const [savedComplete, setSavedComplete] = useState(false);
  const meta = {
    key: GAME.key,
    name: GAME.name,
    color: GAME.color,
    daily: false,
    hideStreak: true,
    icon: <MozaikIcon size={64} />,
  };
  const completion = useCompletion(meta);

  const puzzle = useMemo(() => (date ? generateMozaik(date) : null), [date]);
  const st = saved?.st ?? null;
  const done = saved?.end !== undefined;

  useEffect(() => {
    const day = dayFromUrl();
    setDate(day);
    const s = readSaved(day);
    if (!s) return;
    setSaved(s);
    if (s.end !== undefined) {
      setPlaying(true);
      setSavedComplete(true);
    }
  }, []);
  useEffect(() => {
    if (!date || !saved) return;
    try {
      localStorage.setItem(`t5:mozaik:${date}`, JSON.stringify(saved));
    } catch {
      /* optional */
    }
  }, [saved, date]);
  useEffect(() => {
    if (!playing || done) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [playing, done]);

  const art = useMemo(
    () => st?.tiles.map((t) => (t.length ? tileSvg(t) : null)) ?? [],
    [st?.tiles],
  );

  function play() {
    if (!puzzle) return;
    if (!saved) setSaved({ st: initialState(puzzle), hints: 0, start: Date.now() });
    setNow(Date.now());
    setPlaying(true);
  }
  function restart() {
    if (!puzzle || done) return;
    setSaved({ st: initialState(puzzle), hints: 0, start: Date.now() });
    setHinted([]);
    setMsg(START_MSG);
    setNow(Date.now());
  }
  function tap(i: number) {
    if (!saved || done) return;
    const t = tapTile(saved.st, i);
    if (!t) return;
    const { result, state } = t;
    const next: Saved = { ...saved, st: state };
    setHinted([]);
    if (result.kind === "select") {
      tone(440, 0.08, 0.04);
      setMsg(
        result.hasPair
          ? "Zdaj izberi ploščico z enako plastjo."
          : "Ta ploščica nima para. Izberi drugo.",
      );
    } else if (result.kind === "miss") {
      tone(196, 0.18, 0.07);
      navigator.vibrate?.(40);
      setMsg(result.lost ? `Nič skupnega. Veriga ${result.lost} je prekinjena.` : "Nič skupnega.");
    } else {
      tone(440 * Math.pow(2, Math.min(result.chain, 24) / 12), 0.16, 0.06);
      const names = result.layers.map(layerName).join(" + ");
      setMsg(
        result.end === "cleared"
          ? "Mozaik je počiščen."
          : result.end === "emptied"
            ? `Ploščica je počiščena. Veriga ${result.chain} je sklenjena.`
            : result.end === "noPair"
              ? `Ta ploščica nima več para. Veriga ${result.chain} je sklenjena.`
              : `${names.charAt(0).toUpperCase()}${names.slice(1)} · veriga ${result.chain}`,
      );
      if (result.end === "cleared") {
        next.end = Date.now();
        [523, 659, 784, 1046.5].forEach((f, k) => tone(f, 0.5, 0.1, k * 0.1));
        completion.finish(toResult(next));
      }
    }
    setSaved(next);
  }
  function hint() {
    if (!saved || done) return;
    const pair = hintPair(saved.st.tiles, saved.st.active);
    if (!pair) return;
    setHinted(pair);
    setSaved({ ...saved, hints: saved.hints + 1 });
    setMsg("Označeni ploščici se ujemata.");
  }

  const rules = showRules && (
    <GameRulesSheet
      game={GAME}
      icon={<MozaikIcon size={40} />}
      rules={RULES}
      startLabel={playing ? "Razumem" : "Igraj"}
      onClose={() => setShowRules(false)}
      onConfirm={() => {
        setShowRules(false);
        if (!playing) play();
      }}
    />
  );
  if (!playing || !saved || !st)
    return (
      <>
        <GameWelcome
          game={GAME}
          date={date ?? getPuzzleDate()}
          fact={`${MZ_N} ploščic · ~4 min`}
          icon={<MozaikIcon size={96} />}
          onPlay={play}
          onRules={() => setShowRules(true)}
        />
        {rules}
      </>
    );

  const current = st.chain ? st.moves.filter((m) => m.run === st.run) : [];

  return (
    <GameFlowProvider
      value={{ date: date ?? "", plays: {}, viewSolution: () => setViewingBoard(true) }}
    >
      <GameFrame
        accent="mozaik"
        header={
          <GameHeader
            name={GAME.name}
            icon={<MozaikIcon size={22} />}
            timer={fmt((saved.end ?? now) - saved.start)}
            onRules={() => setShowRules(true)}
            archiveDate={date && date < getPuzzleDate() ? date : null}
          />
        }
      >
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col gap-3 px-4 pt-4 pb-[max(1.875rem,env(safe-area-inset-bottom))]">
          {title && <p className="game-puzzle-title">{title}</p>}
          <div className="flex items-baseline justify-between gap-3 border-b border-foreground pb-2">
            <div className="flex items-baseline gap-2">
              <span
                className="font-serif text-[32px] font-black leading-none tabular-nums"
                style={{ color: st.chain >= 3 ? "var(--mozaik)" : undefined }}
              >
                {st.chain}
              </span>
              <span className="eyebrow text-muted-foreground">Veriga</span>
            </div>
            <p className="text-[13px] tabular-nums text-muted-foreground">
              Najdaljša <b className="text-foreground">{st.best}</b> · plasti{" "}
              <b className="text-foreground">{layersLeft(st.tiles)}</b>
            </p>
          </div>
          <p
            aria-live="polite"
            className="min-h-[2.8em] text-center text-[14px] leading-[1.4] text-muted-foreground"
          >
            {done ? "Mozaik je počiščen." : msg}
          </p>
          <div className="relative w-full" style={{ aspectRatio: `${MZ_COLS} / ${MZ_ROWS}` }}>
            <div
              className="grid h-full w-full grid-cols-5 grid-rows-6"
              role="group"
              aria-label="Mozaik, 6 vrstic in 5 stolpcev"
            >
              {st.tiles.map((tile, i) => {
                const active = i === st.active,
                  marked = hinted.includes(i),
                  src = art[i];
                const where = `Vrstica ${Math.floor(i / MZ_COLS) + 1}, stolpec ${(i % MZ_COLS) + 1}`;
                return (
                  <div key={i} className="p-[2px]">
                    <button
                      type="button"
                      onClick={() => tap(i)}
                      disabled={!src || done}
                      aria-pressed={active}
                      aria-label={
                        src
                          ? `${where}: ${tileName(tile)}${marked ? ", namig" : ""}`
                          : `${where}: prazno`
                      }
                      className={`relative block h-full w-full overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground ${src ? "active:opacity-85" : "border border-dashed border-border"}`}
                      style={src ? { backgroundColor: TILE } : undefined}
                    >
                      {src && (
                        <img
                          src={src}
                          alt=""
                          draggable={false}
                          className="absolute inset-0 h-full w-full"
                        />
                      )}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-0 rounded-[6px]"
                        style={{
                          boxShadow: active
                            ? "inset 0 0 0 4px #1A1A1A, inset 0 0 0 6px #FFFFFF"
                            : marked
                              ? "inset 0 0 0 4px #EA580C, inset 0 0 0 6px #FFFFFF"
                              : undefined,
                        }}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
            <svg
              aria-hidden
              viewBox={`0 0 ${MZ_COLS} ${MZ_ROWS}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              fill="none"
              strokeLinecap="round"
            >
              {current.length > 0 && (
                <path
                  d={trail(current.slice(-4, -1))}
                  stroke="var(--foreground)"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                  opacity={0.3}
                />
              )}
              {current.length > 0 && (
                <path
                  d={trail(current.slice(-1))}
                  stroke="var(--foreground)"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
          </div>
          <p className="text-center text-[13px] text-muted-foreground">
            Namigi: <b className="tabular-nums text-foreground">{saved.hints}</b>
          </p>
          {done ? (
            <div className="text-center">
              <Button
                variant="outline"
                onClick={() => {
                  setViewingBoard(false);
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
      {savedComplete && !viewingBoard && (
        <ResultModal
          meta={meta}
          quiet
          result={toResult(saved)}
          onClose={() => setViewingBoard(true)}
        />
      )}
    </GameFlowProvider>
  );
}
