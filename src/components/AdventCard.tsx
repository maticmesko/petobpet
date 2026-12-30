import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useXmasLive } from "@/components/ChristmasLayer";
import { adventDay } from "@/lib/promo-config";
import { readAdventSolved, isAdventSolved, daysToXmasLabel, setDebugDay } from "@/lib/advent";

/** Festive garland arched over the logo; the star sits exactly on the apex of the wire. */
const LIGHTS = [
  "#B3261E",
  "#E9C46A",
  "#1E5B3E",
  "#E9C46A",
  "#B3261E",
  "#B3261E",
  "#E9C46A",
  "#1E5B3E",
  "#E9C46A",
  "#B3261E",
];
const wireY = (t: number) => 34 - 80 * t * (1 - t); // quadratic M0 34 Q50% -6 100% 34
export function XmasStar() {
  const { live } = useXmasLive();
  if (!live) return null;
  return (
    <div aria-hidden className="relative mx-auto mb-3 h-[46px] w-[260px] md:w-[300px]">
      <svg
        viewBox="0 0 300 46"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <path
          d="M0 34 Q150 -6 300 34"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          className="text-muted-foreground"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {LIGHTS.map((c, i) => {
        const t = (i + 1) / (LIGHTS.length + 1);
        return (
          <span
            key={i}
            className="xm-bulb absolute h-[9px] w-[7px] rounded-full"
            style={{
              left: `calc(${t * 100}% - 3.5px)`,
              top: wireY(t) + 1,
              background: c,
              color: c,
              animationDelay: `${(i % 3) * 0.5}s`,
            }}
          />
        );
      })}
      <svg
        viewBox="0 0 24 24"
        className="xm-star absolute left-1/2 h-[26px] w-[26px]"
        style={{ top: wireY(0.5) - 15, color: "var(--xgold)" }}
      >
        <path d={STAR_PATH} fill="currentColor" />
      </svg>
    </div>
  );
}
/** Symmetric 5-point star, centred on x=12. */
export const STAR_PATH =
  "M12 1.5l3.09 6.26 6.91 1-5 4.87 1.18 6.88L12 17.27l-6.18 3.24L7 13.63 2 8.76l6.91-1z";

export function XmasCountdownLine() {
  const { live, today } = useXmasLive();
  if (!live || !today) return null;
  return (
    <div className="mt-2 font-serif text-[15px] italic text-muted-foreground">
      {daysToXmasLabel(today)}
    </div>
  );
}

/** Home advent card (prototype 60). Before 1. 12. it announces the calendar. */
export function AdventCard() {
  const { live, today, debugDay } = useXmasLive();
  const [count, setCount] = useState(0);
  useEffect(() => setCount(readAdventSolved().length), [debugDay]);
  if (!live || !today) return null;
  const day = adventDay(today);
  if (day > 24) return null;
  const before = day === 0;
  const opened = !before && isAdventSolvedSafe(day);
  const title = before
    ? "Adventni koledar se odpre 1. decembra"
    : opened
      ? `Okence ${day} sveti`
      : `Okence ${day} te čaka`;
  const pct = `${Math.round((count / 24) * 100)}%`;
  const body = (
    <div
      className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl p-[18px] pl-5"
      style={{ background: "var(--xg)", color: "#FBF6EE" }}
    >
      <div className="flex min-w-0 flex-col gap-1.5 text-left">
        <div
          className="text-[11px] font-bold uppercase tracking-[.14em]"
          style={{ color: "#E9C46A" }}
        >
          Adventni koledar
        </div>
        <div className="font-serif text-[23px] font-black leading-[1.05]">{title}</div>
        <div className="text-[13px] leading-snug" style={{ color: "rgba(251,246,238,.82)" }}>
          {before
            ? "Od 1. do 24. decembra vsako jutro ob 5:00 nov okrasek z uganko."
            : "Vsak dan do 24. decembra ekstra uganka. Reši jo in prižgi okrasek na smreki."}
        </div>
        {!before && (
          <div className="mt-1 flex items-center gap-2.5">
            <div
              className="h-1 flex-1 overflow-hidden rounded-sm"
              style={{ background: "rgba(255,255,255,.18)" }}
            >
              <div className="h-full" style={{ width: pct, background: "#E9C46A" }} />
            </div>
            <div className="whitespace-nowrap text-xs font-bold tabular-nums">{count} od 24</div>
          </div>
        )}
      </div>
      <div className="flex flex-col items-center" aria-hidden>
        <div className="h-3 w-0.5" style={{ background: "#E9C46A" }} />
        <div className="h-[7px] w-3.5 rounded-t-sm" style={{ background: "#E9C46A" }} />
        <div
          className="grid h-[62px] w-[62px] place-items-center rounded-full font-serif text-[26px] font-black"
          style={{
            background: opened ? "#FBF6EE" : "#E9C46A",
            color: "#1E5B3E",
            boxShadow: "0 0 0 4px rgba(233,196,106,.25),0 0 22px rgba(233,196,106,.45)",
          }}
        >
          {before ? "★" : day}
        </div>
      </div>
    </div>
  );
  return (
    <>
      {debugDay && <AdventDebugBar day={debugDay} />}
      {before ? (
        body
      ) : (
        <Link to="/advent" className="block active:opacity-85">
          {body}
        </Link>
      )}
    </>
  );
}

/** Admin/dev: simulate any advent day on the homepage (?debug=1&xday=N). */
function AdventDebugBar({ day }: { day: number }) {
  const set = (d: number | null) => {
    setDebugDay(d);
    window.dispatchEvent(new Event("t5:xday"));
  };
  return (
    <div className="mt-4 rounded-[10px] border border-dashed border-border p-2 text-xs">
      <div className="mb-1.5 font-bold uppercase tracking-[.12em] text-muted-foreground">
        Debug · simuliran {day > 24 ? "25." : `${day}.`} december
      </div>
      <div className="grid grid-cols-9 gap-1">
        {Array.from({ length: 25 }, (_, i) => i + 1).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => set(d)}
            className={`h-7 rounded font-bold tabular-nums ${d === day ? "bg-foreground text-background" : "bg-muted"}`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => set(null)}
          className="col-span-2 h-7 rounded border border-border font-bold"
        >
          Izklopi
        </button>
      </div>
    </div>
  );
}
function isAdventSolvedSafe(d: number) {
  try {
    return isAdventSolved(d);
  } catch {
    return false;
  }
}
