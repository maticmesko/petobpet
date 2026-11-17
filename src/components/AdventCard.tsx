import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useXmasLive } from "@/components/ChristmasLayer";
import { adventDay, } from "@/lib/promo-config";
import { readAdventSolved, isAdventSolved, daysToXmasLabel } from "@/lib/advent";
import xmasHero from "@/assets/xmas-hero.jpg";

/** Gold star above the masthead logo during Christmas mode. */
export function XmasStar() {
  const { live } = useXmasLive();
  if (!live) return null;
  return <>
    <img src={xmasHero} alt="Zasnežen Ljubljanski trg z božično smreko in stojnicami" width={1536} height={640} className="mb-[22px] h-[132px] w-full rounded-[14px] object-cover md:h-[180px]" />
    <div aria-hidden className="mb-2 text-[20px] leading-none" style={{ color: "var(--xgold)" }}>★</div>
  </>;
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
