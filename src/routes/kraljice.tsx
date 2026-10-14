import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getPuzzleDate } from "@/lib/time";
import { conflicts, generateKraljice, isSolved } from "@/lib/kraljice";

export const Route = createFileRoute("/kraljice")({
  head: () => ({
    meta: [
      { title: "Kraljice — Top5ob5" },
      { name: "description", content: "Dnevna logična uganka: postavi šest kraljic, eno v vsako vrstico, stolpec in barvno polje." },
      { property: "og:title", content: "Kraljice — Top5ob5" },
      { property: "og:description", content: "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KraljicePage,
});

/** Pastelne barve polj iz prototipa v4 (enake v obeh načinih — ploščica je papir). */
const REGION_COLORS = ["#F2C6BC", "#F5E2A3", "#C7DEBF", "#BCD5EB", "#D8C8EC", "#F1D0AE", "#E6D3C2", "#CFE6E2"];
const INK = "#1A1A1A";

interface Saved {
  m: number[];
  start: number;
  end?: number;
}

function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function KraljicePage() {
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => setDate(getPuzzleDate()), []);
  const puzzle = useMemo(() => (date ? generateKraljice(date) : null), [date]);
  const n = puzzle?.size ?? 6;
  const key = `t5:kraljice:${date}`;

  const [marks, setMarks] = useState<number[]>(() => Array(36).fill(0));
  const [hist, setHist] = useState<number[][]>([]);
  const [start, setStart] = useState<number>(0);
  const [end, setEnd] = useState<number | undefined>();
  const [now, setNow] = useState(0);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    if (!date) return;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        setMarks(s.m);
        setStart(s.start);
        setEnd(s.end);
        return;
      }
    } catch {
      /* ignore */
    }
    setMarks(Array(n * n).fill(0));
    setStart(Date.now());
  }, [date]);

  useEffect(() => {
    if (!date || !start) return;
    try {
      window.localStorage.setItem(key, JSON.stringify({ m: marks, start, end } satisfies Saved));
    } catch {
      /* ignore */
    }
  }, [marks, start, end, date]);

  useEffect(() => {
    if (end) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    setNow(Date.now());
    return () => clearInterval(t);
  }, [end]);

  const bad = useMemo(() => (puzzle ? conflicts(puzzle, marks) : new Set<number>()), [puzzle, marks]);
  const left = n - marks.filter((v) => v === 2).length;
  const done = !!end;

  function tap(i: number) {
    if (!puzzle || done) return;
    const m = [...marks];
    m[i] = (m[i] + 1) % 3;
    setHist((h) => [...h, marks]);
    setMarks(m);
    if (isSolved(puzzle, m)) setEnd(Date.now());
  }
  function undo() {
    if (done || !hist.length) return;
    setMarks(hist[hist.length - 1]);
    setHist((h) => h.slice(0, -1));
  }
  function reset() {
    if (done) return;
    setHist((h) => [...h, marks]);
    setMarks(Array(n * n).fill(0));
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-5">
        <header className="flex items-center justify-between">
          <Link to="/" className="text-[11px] font-bold uppercase tracking-[0.12em]">‹ Domov</Link>
          <span className="font-serif text-[15px] tabular-nums text-muted-foreground">
            {start ? fmt((end ?? now) - start) : "0:00"}
          </span>
          <button onClick={() => setShowRules((v) => !v)} className="text-[11px] font-bold uppercase tracking-[0.12em]">
            Kako igrati
          </button>
        </header>

        <div className="mt-6 flex items-center gap-3 border-b border-foreground pb-3">
          <span aria-hidden className="h-[34px] w-[3px] rounded-[2px]" style={{ background: "var(--kraljice)" }} />
          <div>
            <h1 className="font-serif text-[28px] font-black leading-none">Kraljice</h1>
            <p className="mt-1 text-[12px] text-muted-foreground">{n} × {n} · ne šteje v niz</p>
          </div>
        </div>

        {showRules && (
          <ul className="mt-4 space-y-1.5 rounded-[14px] p-4 text-[14px] leading-snug" style={{ background: "var(--kraljice-soft)" }}>
            <li>V vsaki vrstici, vsakem stolpcu in vsakem barvnem polju mora biti natanko ena kraljica.</li>
            <li>Kraljici se ne smeta dotikati, niti diagonalno.</li>
            <li>Tapni polje enkrat za ×, dvakrat za kraljico. Kršitve se obarvajo rdeče.</li>
          </ul>
        )}

        <div className="mt-6 flex flex-1 flex-col items-center gap-4">
          {puzzle ? (
            <div
              className="grid w-full max-w-[360px] overflow-hidden rounded-[6px]"
              style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, border: `2.5px solid ${INK}` }}
              role="grid"
              aria-label="Plošča Kraljice"
            >
              {marks.map((v, i) => {
                const r = Math.floor(i / n), c = i % n, g = puzzle.regions[i];
                const isBad = bad.has(i);
                const col = REGION_COLORS[g % REGION_COLORS.length];
                return (
                  <button
                    key={i}
                    onClick={() => tap(i)}
                    aria-label={`Vrstica ${r + 1}, stolpec ${c + 1}${v === 2 ? ", kraljica" : v === 1 ? ", ×" : ""}`}
                    className="grid aspect-square place-items-center font-bold leading-none active:brightness-95"
                    style={{
                      background: isBad ? `repeating-linear-gradient(135deg, ${col} 0 6px, rgba(192,38,45,.28) 6px 9px)` : col,
                      borderTop: r ? (puzzle.regions[i - n] !== g ? `2.5px solid ${INK}` : "1px solid rgba(26,26,26,.18)") : undefined,
                      borderLeft: c ? (puzzle.regions[i - 1] !== g ? `2.5px solid ${INK}` : "1px solid rgba(26,26,26,.18)") : undefined,
                      color: isBad ? "var(--error)" : INK,
                      fontSize: v === 2 ? 30 : 18,
                    }}
                  >
                    {v === 2 ? "\u265B\uFE0E" : v === 1 ? "×" : ""}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="aspect-square w-full max-w-[360px] rounded-[6px] bg-muted" />
          )}

          {done ? (
            <div className="w-full max-w-[360px] text-center">
              <p className="font-serif text-[24px] font-black">Rešeno!</p>
              <p className="mt-1 text-[14px] text-muted-foreground">Čas {fmt(end! - start)} · nove kraljice jutri ob 5:00.</p>
              <Link to="/" className="mt-5 block h-[50px] rounded-[12px] bg-foreground text-[15px] font-bold leading-[50px] text-background">
                Na naslovnico
              </Link>
            </div>
          ) : (
            <>
              <p className="text-[13px] text-muted-foreground">
                Še <b className="tabular-nums text-foreground">{left}</b> kraljic · tapni enkrat za ×, dvakrat za kraljico
              </p>
              <div className="mt-auto flex w-full max-w-[340px] gap-2.5">
                <button onClick={undo} className="flex-1 rounded-[12px] border border-border py-3 text-[14px] font-bold">Razveljavi</button>
                <button onClick={reset} className="flex-1 rounded-[12px] border border-border py-3 text-[14px] font-bold">Počisti</button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
