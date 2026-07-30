import { useEffect, useRef, useState } from "react";
import audio from "@/assets/furelise.mp3.asset.json";

const STAGES = [0.1, 0.5, 1, 2, 5] as const;
const ANSWER = "za elizo";

function fmt(n: number) {
  return `${n.toString().replace(".", ",")} s`;
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function OdmevDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const elRef = useRef<HTMLAudioElement | null>(null);
  const stopRef = useRef<number | null>(null);
  const [stage, setStage] = useState(0);
  const [played, setPlayed] = useState(false);
  const [q, setQ] = useState("");
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    return () => {
      if (stopRef.current) window.clearTimeout(stopRef.current);
      elRef.current?.pause();
    };
  }, []);

  function play(seconds: number) {
    let el = elRef.current;
    if (!el) {
      el = new Audio(audio.url);
      el.preload = "auto";
      elRef.current = el;
    }
    if (stopRef.current) window.clearTimeout(stopRef.current);
    el.currentTime = 0;
    void el.play().catch(() => {});
    stopRef.current = window.setTimeout(() => el!.pause(), seconds * 1000);
    setPlayed(true);
  }

  function next() {
    const n = Math.min(stage + 1, STAGES.length - 1);
    setStage(n);
    play(STAGES[n]);
  }

  function select() {
    if (stopRef.current) window.clearTimeout(stopRef.current);
    elRef.current?.pause();
    setSolved(true);
    onSolved();
  }

  if (solved) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div className="rounded-xl px-4 py-4 text-white" style={{ backgroundColor: color }}>
          <div className="text-[10px] font-bold uppercase tracking-widest opacity-90">
            Ujeto v {fmt(STAGES[stage])} · {stage + 1}. poskus
          </div>
          <div className="mt-1 text-sm font-bold">Za Elizo — Ludwig van Beethoven</div>
        </div>
      </div>
    );
  }

  const matches = normalize(q).length >= 3 && ANSWER.startsWith(normalize(q).slice(0, ANSWER.length));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2">
        <button
          onClick={() => play(STAGES[stage])}
          className="h-12 rounded-xl border-[1.5px] text-sm font-bold"
          style={{ borderColor: color, color }}
        >
          ▶ Predvajaj {fmt(STAGES[stage])}
        </button>
        {played && stage < STAGES.length - 1 && (
          <>
            <div className="text-center text-xs text-muted-foreground">
              Še ne veš? Vsak poskus odpre daljši odlomek.
            </div>
            <button
              onClick={next}
              className="h-12 rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: color }}
            >
              Naslednji odlomek · {fmt(STAGES[stage + 1])}
            </button>
          </>
        )}
      </div>

      {played && (
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Vpiši naslov ali izvajalca
          </div>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Išči po naslovu ali izvajalcu"
            className="w-full h-11 rounded-xl border-[1.5px] border-border bg-card px-3 text-sm"
          />
          {matches && (
            <button
              onClick={select}
              className="w-full rounded-xl border-[1.5px] bg-card px-3 py-2.5 text-left text-sm font-semibold"
              style={{ borderColor: color }}
            >
              Za Elizo <span className="text-muted-foreground font-normal">— Ludwig van Beethoven</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
