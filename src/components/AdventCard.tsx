import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useXmasLive } from "@/components/ChristmasLayer";
import { adventDay, } from "@/lib/promo-config";
import { readAdventSolved, isAdventSolved, daysToXmasLabel } from "@/lib/advent";

/** Animated festive garland + star above the masthead logo during Christmas mode. */
const LIGHTS = ["#B3261E", "#E9C46A", "#1E5B3E", "#E9C46A", "#B3261E", "#E9C46A", "#1E5B3E", "#E9C46A", "#B3261E"];
export function XmasStar() {
  const { live } = useXmasLive();
  if (!live) return null;
  return (
    <div aria-hidden className="relative mx-auto mb-3 h-[46px] w-[260px] md:w-[300px]">
      <div className="xm-star absolute left-1/2 top-0 -translate-x-1/2 text-[26px] leading-none" style={{ color: "var(--xgold)" }}>★</div>
      <svg viewBox="0 0 300 40" className="absolute inset-x-0 top-[12px] h-[34px] w-full" preserveAspectRatio="none">
        <path d="M4 6 Q150 44 296 6" fill="none" stroke="currentColor" strokeWidth="1" className="text-muted-foreground" />
      </svg>
      {LIGHTS.map((c, i) => {
        const t = (i + 1) / (LIGHTS.length + 1);
        const x = t * 100, y = 12 + (6 + 76 * t * (1 - t)) * 0.85 - 4.5;
        return <span key={i} className="xm-bulb absolute h-[9px] w-[7px] rounded-full"
          style={{ left: `calc(${x}% - 3.5px)`, top: y, background: c, color: c, animationDelay: `${(i % 3) * 0.5}s` }} />;
      })}
    </div>
  );
}

export function XmasCountdownLine() {
  const { live, today } = useXmasLive();
  if (!live || !today) return null;
  return <div className="mt-2 font-serif text-[15px] italic text-muted-foreground">{daysToXmasLabel(today)}</div>;
}

/** Home advent card (prototype 60). Before 1. 12. it announces the calendar. */
export function AdventCard() {
  const { live, today } = useXmasLive();
  const [count, setCount] = useState(0);
  useEffect(() => setCount(readAdventSolved().length), []);
  if (!live || !today) return null;
  const day = adventDay(today);
  if (day > 24) return null;
  const before = day === 0;
  const opened = !before && isAdventSolvedSafe(day);
  const title = before ? "Adventni koledar se odpre 1. decembra" : opened ? `Okence ${day} sveti` : `Okence ${day} te čaka`;
  const pct = `${Math.round((count / 24) * 100)}%`;
  const body = (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl p-[18px] pl-5" style={{ background: "var(--xg)", color: "#FBF6EE" }}>
      <div className="flex min-w-0 flex-col gap-1.5 text-left">
        <div className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: "#E9C46A" }}>Adventni koledar</div>
        <div className="font-serif text-[23px] font-black leading-[1.05]">{title}</div>
        <div className="text-[13px] leading-snug" style={{ color: "rgba(251,246,238,.82)" }}>
          {before ? "Od 1. do 24. decembra vsako jutro ob 5:00 nov okrasek z uganko." : "Vsak dan do 24. decembra ekstra uganka. Reši jo in prižgi okrasek na smreki."}
        </div>
        {!before && (
          <div className="mt-1 flex items-center gap-2.5">
            <div className="h-1 flex-1 overflow-hidden rounded-sm" style={{ background: "rgba(255,255,255,.18)" }}><div className="h-full" style={{ width: pct, background: "#E9C46A" }} /></div>
            <div className="whitespace-nowrap text-xs font-bold tabular-nums">{count} od 24</div>
          </div>
        )}
      </div>
      <div className="flex flex-col items-center" aria-hidden>
        <div className="h-3 w-0.5" style={{ background: "#E9C46A" }} />
        <div className="h-[7px] w-3.5 rounded-t-sm" style={{ background: "#E9C46A" }} />
        <div className="grid h-[62px] w-[62px] place-items-center rounded-full font-serif text-[26px] font-black"
          style={{ background: opened ? "#FBF6EE" : "#E9C46A", color: "#1E5B3E", boxShadow: "0 0 0 4px rgba(233,196,106,.25),0 0 22px rgba(233,196,106,.45)" }}>
          {before ? "★" : day}
        </div>
      </div>
    </div>
  );
  return before ? body : <Link to="/advent" className="block active:opacity-85">{body}</Link>;
}
function isAdventSolvedSafe(d: number) { try { return isAdventSolved(d); } catch { return false; } }
