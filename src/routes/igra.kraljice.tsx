import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { GameFrame } from "@/components/GameFrame";
import { GameHeader } from "@/components/GameHeader";
import { GameActionBar } from "@/components/GameActionBar";
import { usePuzzleTitle } from "@/lib/game-presentation";
import { getPuzzleDate } from "@/lib/time";
import { dayFromUrl } from "@/lib/shelves";
import { AccessGate } from "@/components/billing/AccessGate";
import { conflicts, generateKraljice, isSolved } from "@/lib/kraljice";
import { autoExcluded } from "@/lib/kraljice-auto-x";
import { GameWelcome } from "@/components/GameWelcome";
import { GameRulesSheet } from "@/components/GameRulesSheet";
import { KraljiceIcon } from "@/components/icons/KraljiceIcon";
import { Button } from "@/components/ui/button";
import { HintButton, ACTION_BTN_OUTLINE } from "@/components/HintButton";
import { Switch } from "@/components/ui/switch";
import { ResultModal } from "@/components/ResultModal";
import { useCompletion } from "@/components/completion/GameCompletion";
import { GameFlowProvider } from "@/lib/game-flow";

export const Route = createFileRoute("/igra/kraljice")({
  validateSearch: (s: Record<string, unknown>): { d?: string } => ({
    d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Kraljice — Top5ob5" },
      {
        name: "description",
        content:
          "Dnevna logična uganka: postavi šest kraljic, eno v vsako vrstico, stolpec in barvno polje.",
      },
      { property: "og:title", content: "Kraljice — Top5ob5" },
      {
        property: "og:description",
        content: "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.",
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
    <AccessGate game="kraljice" date={d ?? getPuzzleDate()}>
      <KraljicePage />
    </AccessGate>
  );
}

const GAME = {
  key: "kraljice" as const,
  name: "Kraljice",
  shortHow: "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.",
  tagline: "Kraljice se ne dotikajo.",
  color: "kraljice",
  emoji: "♛",
  route: "/igra/kraljice",
};
const RULES = [
  "V vsaki vrstici, stolpcu in barvnem polju mora biti natanko ena kraljica. Kraljice se ne smejo dotikati, niti diagonalno.",
  "Tapni polje enkrat za ×, dvakrat za kraljico in tretjič, da ga izprazniš. Kršitve se obarvajo rdeče.",
  "Samodejni križci označijo polja, ki jih postavljena kraljica izključi. Ko jo odstraniš, se samodejne oznake umaknejo. Poteze lahko razveljaviš ali počistiš.",
];
interface Saved {
  m: number[];
  start: number;
  end?: number;
  h?: number;
}
function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function KraljicePage() {
  const [date, setDate] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const title = usePuzzleTitle(GAME.key, date);
  const [ready, setReady] = useState(false);
  const [marks, setMarks] = useState<number[]>(() => Array(36).fill(0));
  const [hist, setHist] = useState<number[][]>([]);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState<number | undefined>();
  const [now, setNow] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [autoX, setAutoX] = useState(false);
  const [viewingSolution, setViewingSolution] = useState(false);
  const [savedComplete, setSavedComplete] = useState(false);
  const completionMeta = {
    key: GAME.key,
    name: GAME.name,
    color: GAME.color,
    daily: false,
    hideStreak: true,
    canViewSolution: true,
    icon: <KraljiceIcon size={64} />,
  };
  const completion = useCompletion(completionMeta);
  useEffect(() => {
    const day = dayFromUrl();
    setDate(day);
    try {
      const raw = localStorage.getItem(`t5:kraljice:${day}`);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        if (
          Array.isArray(saved.m) &&
          saved.m.length === 36 &&
          saved.m.every((v) => v === 0 || v === 1 || v === 2) &&
          Number.isFinite(saved.start)
        ) {
          setMarks(saved.m);
          setStart(saved.start);
          setEnd(saved.end);
          if (typeof saved.h === "number") setHintsUsed(saved.h);
          if (typeof saved.end === "number") {
            setPlaying(true);
            setSavedComplete(true);
          }
        }
      }
      setAutoX(localStorage.getItem("t5:kraljice:autoX") === "true");
    } catch {
      /* Storage is optional. */
    }
    setReady(true);
  }, []);
  const [hintsUsed, setHintsUsed] = useState(0);
  const puzzle = useMemo(() => (date ? generateKraljice(date) : null), [date]);
  const n = puzzle?.size ?? 6;
  useEffect(() => {
    if (!date || !start || !ready) return;
    try {
      localStorage.setItem(
        `t5:kraljice:${date}`,
        JSON.stringify({ m: marks, start, end, h: hintsUsed } satisfies Saved),
      );
    } catch {
      /* Storage is optional. */
    }
  }, [marks, start, end, date, ready, hintsUsed]);
  useEffect(() => {
    if (!playing || end) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [playing, end]);
  const bad = useMemo(
    () => (puzzle ? conflicts(puzzle, marks) : new Set<number>()),
    [puzzle, marks],
  );
  const excluded = useMemo(
    () => (puzzle && autoX ? autoExcluded(puzzle, marks) : new Set<number>()),
    [puzzle, marks, autoX],
  );
  const left = n - marks.filter((v) => v === 2).length;
  const done = end !== undefined;
  function play() {
    if (!ready) return;
    if (!start) setStart(Date.now());
    setNow(Date.now());
    setPlaying(true);
  }
  function tap(i: number) {
    if (!puzzle || done) return;
    const next = [...marks];
    next[i] = excluded.has(i) ? 2 : (next[i] + 1) % 3;
    setHist((h) => [...h, marks]);
    setMarks(next);
    if (isSolved(puzzle, next)) {
      const finished = Date.now();
      setEnd(finished);
      completion.finish({
        solved: true,
        gaveUp: false,
        totalMs: finished - start,
        hintsUsed,
        mistakes: 0,
        hideHintFacts: hintsUsed === 0,
      });
    }
  }
  function hintQueen() {
    if (!puzzle || done) return;
    const r = puzzle.solution.findIndex((c, row) => marks[row * n + c] !== 2);
    if (r < 0) return;
    const next = [...marks];
    for (let c = 0; c < n; c++) if (next[r * n + c] === 2) next[r * n + c] = 0;
    next[r * n + puzzle.solution[r]] = 2;
    setHist((h) => [...h, marks]);
    setMarks(next);
    setHintsUsed((h) => h + 1);
    if (isSolved(puzzle, next)) {
      const finished = Date.now();
      setEnd(finished);
      completion.finish({
        solved: true,
        gaveUp: false,
        totalMs: finished - start,
        hintsUsed: hintsUsed + 1,
        mistakes: 0,
      });
    }
  }
  function undo() {
    const previous = hist.at(-1);
    if (done || !previous) return;
    setMarks(previous);
    setHist((h) => h.slice(0, -1));
  }
  function reset() {
    if (done) return;
    setHist((h) => [...h, marks]);
    setMarks(Array(n * n).fill(0));
  }
  const rules = showRules && (
    <GameRulesSheet
      game={GAME}
      icon={<KraljiceIcon size={40} />}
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
          icon={<KraljiceIcon size={96} />}
          onPlay={play}
          onRules={() => setShowRules(true)}
        />
        {rules}
      </>
    );
  return (
    <GameFlowProvider
      value={{ date: date ?? "", plays: {}, viewSolution: () => setViewingSolution(true) }}
    >
      <GameFrame
        accent="kraljice"
        header={
          <GameHeader
            name={GAME.name}
            icon={<KraljiceIcon size={22} />}
            timer={fmt((end ?? now) - start)}
            onRules={() => setShowRules(true)}
            archiveDate={date && date < getPuzzleDate() ? date : null}
          />
        }
      >
        <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-4 pt-4 pb-[max(1.875rem,env(safe-area-inset-bottom))]">
          {title && <p className="game-puzzle-title">{title}</p>}
          <p className="mt-3.5 text-center text-[15px] leading-[21px]">
            Ena kraljica v vsaki vrstici, stolpcu in barvnem polju.
            <br />
            Kraljice se ne dotikajo.
          </p>
          {puzzle && (
            <div
              role="group"
              aria-label="Plošča Kraljice"
              className={`kr-board mt-4 grid w-full overflow-hidden rounded-[8px] ${done ? "kr-won" : ""}`}
              style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
            >
              {marks.map((v, i) => {
                const r = Math.floor(i / n),
                  c = i % n,
                  g = puzzle.regions[i],
                  isAuto = excluded.has(i);
                return (
                  <Button
                    key={i}
                    variant="ghost"
                    onClick={() => tap(i)}
                    disabled={done}
                    aria-label={`Vrstica ${r + 1}, stolpec ${c + 1}${v === 2 ? ", kraljica" : v === 1 || isAuto ? ", ×" : ""}`}
                    aria-pressed={v === 2}
                    data-conflict={bad.has(i)}
                    data-top={r ? (puzzle.regions[i - n] !== g ? "region" : "thin") : "none"}
                    data-left={c ? (puzzle.regions[i - 1] !== g ? "region" : "thin") : "none"}
                    className="kr-cell aspect-square h-auto w-full font-bold leading-none disabled:opacity-100"
                    style={{ "--kr-region": `var(--kr-region-${g % 8})` } as CSSProperties}
                  >
                    {v === 2 ? (
                      <span
                        className="kr-queen text-[30px]"
                        style={{ animationDelay: done ? `${r * 110}ms` : undefined }}
                      >
                        {"\u265B\uFE0E"}
                      </span>
                    ) : v === 1 || isAuto ? (
                      <span className={`text-[18px] ${isAuto ? "kr-auto" : ""}`}>×</span>
                    ) : null}
                  </Button>
                );
              })}
            </div>
          )}
          {done ? (
            <div className="mt-4 text-center">
              <p className="text-sm text-muted-foreground">Rešeno · {fmt((end ?? now) - start)}</p>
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
            </div>
          ) : (
            <>
              <p
                className="mt-3 text-center text-[13px] leading-5 text-muted-foreground"
                aria-live="polite"
              >
                Še <b className="text-foreground">{left}</b> kraljic · tapni enkrat za ×, dvakrat za
                kraljico
              </p>
              <label
                className="mx-auto mt-3 flex items-center gap-2.5 text-[13px] font-bold"
                htmlFor="kraljice-auto-x"
              >
                Samodejni križci
                <Switch
                  id="kraljice-auto-x"
                  checked={autoX}
                  onCheckedChange={(value) => {
                    setAutoX(value);
                    try {
                      localStorage.setItem("t5:kraljice:autoX", String(value));
                    } catch {
                      /* optional */
                    }
                  }}
                />
              </label>
              <GameActionBar>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant="outline"
                    size="xl"
                    className={ACTION_BTN_OUTLINE}
                    onClick={undo}
                    disabled={!hist.length}
                  >
                    Razveljavi
                  </Button>
                  <Button
                    variant="outline"
                    size="xl"
                    className={ACTION_BTN_OUTLINE}
                    onClick={reset}
                  >
                    Počisti
                  </Button>
                  <HintButton onUse={hintQueen} />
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
            totalMs: (end ?? start) - start,
            hintsUsed: 0,
            mistakes: 0,
            hideHintFacts: true,
          }}
          onClose={() => setViewingSolution(true)}
        />
      )}
    </GameFlowProvider>
  );
}
