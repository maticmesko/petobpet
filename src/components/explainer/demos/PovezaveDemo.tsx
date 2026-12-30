import { useState } from "react";

const TILES = ["JABOLKO", "MIZA", "HRUŠKA", "STOL", "OMARA", "SLIVA", "POSTELJA", "BANANA"];
const GROUPS = [
  { label: "SADJE", words: ["JABOLKO", "HRUŠKA", "SLIVA", "BANANA"] },
  { label: "POHIŠTVO", words: ["MIZA", "STOL", "OMARA", "POSTELJA"] },
];

export function PovezaveDemo({
  color,
  soft,
  onSolved,
}: {
  color: string;
  soft: string;
  onSolved: (matchedLabel: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [matched, setMatched] = useState<{ label: string; words: string[] } | null>(null);
  const [shake, setShake] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function toggle(w: string) {
    if (matched) return;
    setMsg(null);
    setSelected((s) => (s.includes(w) ? s.filter((x) => x !== w) : s.length < 4 ? [...s, w] : s));
  }

  function check() {
    if (selected.length !== 4 || matched) return;
    const g = GROUPS.find((g) => g.words.every((w) => selected.includes(w)));
    if (g) {
      setMatched({ label: g.label, words: g.words });
      setMsg("To je povezava!");
      onSolved(g.label);
    } else {
      setShake(true);
      setTimeout(() => setShake(false), 220);
      setMsg("Te štiri še nimajo iste povezave.");
      setSelected([]);
    }
  }

  if (matched) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div
          className="flex items-center justify-between rounded-[var(--r-card)] px-4 py-4 text-white"
          style={{ backgroundColor: color }}
        >
          <span className="text-xs font-bold uppercase tracking-widest">{matched.label} ✓</span>
          <span className="text-[11px] font-bold uppercase tracking-widest opacity-90">
            To je povezava!
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {matched.words.map((w) => (
            <span
              key={w}
              className="px-2.5 py-1 text-[11px] font-bold tracking-wide"
              style={{ backgroundColor: soft, color, borderRadius: "var(--r-cell)" }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={shake ? "animate-[shk_0.22s_ease]" : ""}>
      <div className="grid grid-cols-4 gap-1.5">
        {TILES.map((w) => {
          const on = selected.includes(w);
          return (
            <button
              key={w}
              onClick={() => toggle(w)}
              className="h-14 text-[10px] sm:text-[11px] font-bold tracking-wide transition-colors"
              style={{
                backgroundColor: on ? color : "var(--card)",
                color: on ? "white" : "var(--foreground)",
                border: `1.5px solid ${on ? color : "var(--border)"}`,
                borderRadius: "var(--r-cell)",
                minHeight: 44,
              }}
              aria-pressed={on}
            >
              {w}
            </button>
          );
        })}
      </div>
      <div
        className="mt-3 min-h-[1.25rem] text-center text-xs text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {msg ?? (selected.length === 0 ? "Izberi 4 besede." : `${selected.length} / 4`)}
      </div>
      <button
        onClick={check}
        disabled={selected.length !== 4}
        className="mt-2 w-full h-12 text-sm font-bold text-white disabled:opacity-40"
        style={{ backgroundColor: color, borderRadius: "var(--r-btn)" }}
      >
        Preveri
      </button>
      <style>{`@keyframes shk{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}`}</style>
    </div>
  );
}
