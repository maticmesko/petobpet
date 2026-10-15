import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { getPuzzleDate } from "@/lib/time";
import { dayFromUrl } from "@/lib/shelves";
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
  validateSearch: (s: Record<string, unknown>): { d?: string } => ({ d: typeof s.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? s.d : undefined }),
  head: () => ({ meta: [
    { title: "Kraljice — Top5ob5" },
    { name: "description", content: "Dnevna logična uganka: postavi šest kraljic, eno v vsako vrstico, stolpec in barvno polje." },
    { property: "og:title", content: "Kraljice — Top5ob5" },
    { property: "og:description", content: "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: KraljicePage,
});

const GAME = { key: "kraljice" as const, name: "Kraljice", shortHow: "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.", tagline: "Kraljice se ne dotikajo.", color: "kraljice", emoji: "♛", route: "/igra/kraljice" };
const RULES = [
  "V vsaki vrstici, stolpcu in barvnem polju mora biti natanko ena kraljica. Kraljice se ne smejo dotikati, niti diagonalno.",
  "Tapni polje enkrat za ×, dvakrat za kraljico in tretjič, da ga izprazniš. Kršitve se obarvajo rdeče.",
  "Auto-X označi polja, ki jih postavljena kraljica izključi. Ko jo odstraniš, se samodejne oznake umaknejo. Poteze lahko razveljaviš ali počistiš.",
];
interface Saved { m: number[]; start: number; end?: number }
function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function KraljicePage() {
  const [date, setDate] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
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
  const completionMeta = { key: GAME.key, name: GAME.name, color: GAME.color, daily: false, hideScore: true, hideStreak: true, canViewSolution: true, icon: <KraljiceIcon size={64} /> };
  const completion = useCompletion(completionMeta);
  useEffect(() => {
    const day = dayFromUrl();
    setDate(day);
    try {
      const raw = localStorage.getItem(`t5:kraljice:${day}`);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        if (Array.isArray(saved.m) && saved.m.length === 36 && saved.m.every(v => v === 0 || v === 1 || v === 2) && Number.isFinite(saved.start)) {
          setMarks(saved.m); setStart(saved.start); setEnd(saved.end);
          if (typeof saved.end === "number") { setPlaying(true); setSavedComplete(true); }
        }
      }
      setAutoX(localStorage.getItem("t5:kraljice:autoX") === "true");
    } catch { /* Storage is optional. */ }
    setReady(true);
  }, []);
  const [hintsUsed, setHintsUsed] = useState(0);
  const puzzle = useMemo(() => date ? generateKraljice(date) : null, [date]);
  const n = puzzle?.size ?? 6;
  useEffect(() => {
    if (!date || !start || !ready) return;
    try { localStorage.setItem(`t5:kraljice:${date}`, JSON.stringify({ m: marks, start, end } satisfies Saved)); } catch { /* Storage is optional. */ }
  }, [marks, start, end, date, ready]);
  useEffect(() => {
    if (!playing || end) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [playing, end]);
  const bad = useMemo(() => puzzle ? conflicts(puzzle, marks) : new Set<number>(), [puzzle, marks]);
  const excluded = useMemo(() => puzzle && autoX ? autoExcluded(puzzle, marks) : new Set<number>(), [puzzle, marks, autoX]);
  const left = n - marks.filter(v => v === 2).length;
  const done = end !== undefined;
  function play() { if (!ready) return; if (!start) setStart(Date.now()); setNow(Date.now()); setPlaying(true); }
  function tap(i: number) {
    if (!puzzle || done) return;
    const next = [...marks];
    next[i] = excluded.has(i) ? 2 : (next[i] + 1) % 3;
    setHist(h => [...h, marks]); setMarks(next);
    if (isSolved(puzzle, next)) {
      const finished = Date.now();
      setEnd(finished);
      completion.finish({ solved: true, gaveUp: false, totalMs: finished - start, hintsUsed, mistakes: 0, hideHintFacts: hintsUsed === 0 });
    }
  }
  function hintQueen() {
    if (!puzzle || done) return;
    const r = puzzle.solution.findIndex((c, row) => marks[row * n + c] !== 2);
    if (r < 0) return;
    const next = [...marks];
    for (let c = 0; c < n; c++) if (next[r * n + c] === 2) next[r * n + c] = 0;
    next[r * n + puzzle.solution[r]] = 2;
    setHist(h => [...h, marks]); setMarks(next); setHintsUsed(h => h + 1);
    if (isSolved(puzzle, next)) {
      const finished = Date.now();
      setEnd(finished);
      completion.finish({ solved: true, gaveUp: false, totalMs: finished - start, hintsUsed: hintsUsed + 1, mistakes: 0 });
    }
  }
  function undo() {
    const previous = hist.at(-1);
    if (done || !previous) return;
    setMarks(previous); setHist(h => h.slice(0, -1));
  }
  function reset() { if (done) return; setHist(h => [...h, marks]); setMarks(Array(n * n).fill(0)); }
  const rules = showRules && <GameRulesSheet game={GAME} icon={<KraljiceIcon size={40} />} rules={RULES} startLabel={playing ? "Razumem" : "Igraj"} onClose={() => setShowRules(false)} onConfirm={() => { setShowRules(false); if (!playing) play(); }} />;
  if (!playing) return <><GameWelcome game={GAME} date={date ?? getPuzzleDate()} icon={<KraljiceIcon size={96} />} onPlay={play} onRules={() => setShowRules(true)} />{rules}</>;
  return (
    <GameFlowProvider value={{ date: date ?? "", plays: {}, viewSolution: () => setViewingSolution(true) }}>
    <main className="flex min-h-[100dvh] flex-col bg-background text-foreground pt-[env(safe-area-inset-top)]">
      <header className="grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-border px-3.5">
        <Link to="/" aria-label="Nazaj domov" className="justify-self-start text-[22px] leading-none">←</Link>
        <div className="flex items-center gap-2"><KraljiceIcon size={22} /><h1 className="font-serif text-[17px] font-bold">Kraljice</h1></div>
        <div className="flex items-center justify-self-end gap-3"><span className="text-[14px] font-bold tabular-nums">{fmt((end ?? now) - start)}</span><Button variant="ghost" size="icon" aria-label="Pravila" onClick={() => setShowRules(true)} className="size-6 rounded-full border-[1.5px] border-foreground p-0 text-[13px] font-bold">?</Button></div>
      </header>
      <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col px-[25px] pb-[max(1.875rem,env(safe-area-inset-bottom))]">
        <p className="-mx-[14px] mt-4 text-center text-[15px] leading-[21px]">Ena kraljica v vsaki vrstici, stolpcu in barvnem polju.<br />Kraljice se ne dotikajo.</p>
        {puzzle && <div role="group" aria-label="Plošča Kraljice" className={`kr-board mt-4 grid w-full overflow-hidden rounded-[8px] ${done ? "kr-won" : ""}`} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {marks.map((v, i) => {
            const r = Math.floor(i / n), c = i % n, g = puzzle.regions[i], isAuto = excluded.has(i);
            return <Button key={i} variant="ghost" onClick={() => tap(i)} disabled={done} aria-label={`Vrstica ${r + 1}, stolpec ${c + 1}${v === 2 ? ", kraljica" : v === 1 || isAuto ? ", ×" : ""}`} aria-pressed={v === 2} data-conflict={bad.has(i)} data-top={r ? puzzle.regions[i - n] !== g ? "region" : "thin" : "none"} data-left={c ? puzzle.regions[i - 1] !== g ? "region" : "thin" : "none"} className="kr-cell aspect-square h-auto w-full font-bold leading-none disabled:opacity-100" style={{ "--kr-region": `var(--kr-region-${g % 8})` } as CSSProperties}>
              {v === 2 ? <span className="kr-queen text-[30px]" style={{ animationDelay: done ? `${r * 110}ms` : undefined }}>{"\u265B\uFE0E"}</span> : v === 1 || isAuto ? <span className={`text-[18px] ${isAuto ? "kr-auto" : ""}`}>×</span> : null}
            </Button>;
          })}
        </div>}
        {done ? <div className="mt-4 text-center"><p className="text-sm text-muted-foreground">Rešeno · {fmt((end ?? now) - start)}</p><Button className="mt-4" variant="outline" onClick={() => { setViewingSolution(false); setSavedComplete(true); }}>Poglej rezultat</Button></div> : <>
          <p className="mt-3 text-center text-[13px] leading-5 text-muted-foreground" aria-live="polite">Še <b className="text-foreground">{left}</b> kraljic · tapni enkrat za ×, dvakrat za kraljico</p>
          <label className="mx-auto mt-3 flex items-center gap-2.5 text-[13px] font-bold" htmlFor="kraljice-auto-x">Auto-X<Switch id="kraljice-auto-x" checked={autoX} onCheckedChange={value => { setAutoX(value); try { localStorage.setItem("t5:kraljice:autoX", String(value)); } catch { /* optional */ } }} /></label>
          <div className="mt-auto grid grid-cols-3 gap-2 pt-8"><Button variant="outline" size="xl" className={ACTION_BTN_OUTLINE} onClick={undo} disabled={!hist.length}>Razveljavi</Button><Button variant="outline" size="xl" className={ACTION_BTN_OUTLINE} onClick={reset}>Počisti</Button><HintButton onUse={hintQueen} /></div>
        </>}
      </div>
      {rules}
    </main>
    {completion.node}
    {savedComplete && !viewingSolution && <ResultModal meta={completionMeta} quiet result={{ solved: true, gaveUp: false, totalMs: (end ?? start) - start, hintsUsed: 0, mistakes: 0, hideHintFacts: true }} onClose={() => setViewingSolution(true)} />}
    </GameFlowProvider>
  );
}
