import { useRef, useState } from "react";

// Frère Jacques / Mojster Jaka — first 4 bars, in C major
const NOTES: Array<{ f: number; d: number }> = [
  { f: 261.63, d: 0.35 }, // C
  { f: 293.66, d: 0.35 }, // D
  { f: 329.63, d: 0.35 }, // E
  { f: 261.63, d: 0.35 }, // C
  { f: 261.63, d: 0.35 },
  { f: 293.66, d: 0.35 },
  { f: 329.63, d: 0.35 },
  { f: 261.63, d: 0.35 },
];

function playSample(seconds: number, ctx: AudioContext) {
  const now = ctx.currentTime;
  let t = now;
  const gain = ctx.createGain();
  gain.gain.value = 0.15;
  gain.connect(ctx.destination);
  for (const n of NOTES) {
    if (t - now >= seconds) break;
    const dur = Math.min(n.d, seconds - (t - now));
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = n.f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9, t + 0.02);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g).connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    t += dur;
  }
}

export function OdmevDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const [stage, setStage] = useState<"initial" | "short" | "long" | "search" | "solved">("initial");
  const [q, setQ] = useState("");

  function ensureCtx() {
    if (!ctxRef.current) {
      const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      ctxRef.current = new AC();
    }
    return ctxRef.current!;
  }

  function playShort() {
    playSample(0.1, ensureCtx());
    setStage("short");
  }
  function playLong() {
    playSample(0.5, ensureCtx());
    setStage("long");
  }
  function select() {
    setStage("solved");
    onSolved();
  }

  if (stage === "solved") {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div
          className="rounded-xl px-4 py-4 text-white"
          style={{ backgroundColor: color }}
        >
          <div className="text-[10px] font-bold uppercase tracking-widest opacity-90">Ujeto v 0,5 sekunde!</div>
          <div className="mt-1 text-sm font-bold">Mojster Jaka — ljudska</div>
        </div>
      </div>
    );
  }

  const showLong = stage === "short" || stage === "long" || stage === "search";
  const showSearch = stage === "long" || stage === "search";
  const matches = showSearch && q.trim().toLowerCase().startsWith("mojster");

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2">
        <button
          onClick={playShort}
          className="h-12 rounded-xl border-[1.5px] text-sm font-bold"
          style={{ borderColor: color, color }}
        >
          ▶ Predvajaj 0,1 s
        </button>
        {showLong && (
          <>
            <div className="text-center text-xs text-muted-foreground">Še ne veš? Poslušaj malo dlje.</div>
            <button
              onClick={playLong}
              className="h-12 rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: color }}
            >
              Naslednji odlomek · 0,5 s
            </button>
          </>
        )}
      </div>

      {showSearch && (
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Za vajo vpiši: Mojster Jaka
          </div>
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setStage("search"); }}
            placeholder="Išči po naslovu ali izvajalcu"
            className="w-full h-11 rounded-xl border-[1.5px] border-border bg-card px-3 text-sm"
          />
          {matches && (
            <button
              onClick={select}
              className="w-full rounded-xl border-[1.5px] bg-card px-3 py-2.5 text-left text-sm font-semibold"
              style={{ borderColor: color }}
            >
              Mojster Jaka <span className="text-muted-foreground font-normal">— ljudska</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
