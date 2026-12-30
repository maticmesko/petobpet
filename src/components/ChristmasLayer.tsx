import { setAdventSlots, readDebugDay, setDebugDay } from "@/lib/advent";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { getPromoConfig } from "@/lib/promo.functions";
import { DEFAULT_PROMO, isXmasLive } from "@/lib/promo-config";
import { getPuzzleDate } from "@/lib/time";

export function useXmasLive() {
  const q = useQuery({ queryKey: ["promo"], queryFn: () => getPromoConfig(), staleTime: 60_000 });
  const [today, setToday] = useState<string | null>(null);
  const [dbg, setDbg] = useState<number | null>(null);
  useEffect(() => {
    const sync = () => {
      const p = new URLSearchParams(window.location.search);
      const allowed = import.meta.env.DEV || !!localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
      if (allowed && p.get("xday")) setDebugDay(Number(p.get("xday")) || null);
      else if (allowed && p.get("debug") === "1" && !readDebugDay()) setDebugDay(1);
      setDbg(allowed ? readDebugDay() : null);
    };
    sync();
    setToday(getPuzzleDate());
    window.addEventListener("t5:xday", sync);
    return () => window.removeEventListener("t5:xday", sync);
  }, []);
  setAdventSlots(q.data?.advent);
  if (dbg) return { live: true, today: `2026-12-${String(dbg).padStart(2, "0")}`, debugDay: dbg };
  return {
    live: !!today && isXmasLive(q.data ?? DEFAULT_PROMO, today),
    today,
    debugDay: null as number | null,
  };
}

export function Snow({ n = 36, className = "" }: { n?: number; className?: string }) {
  return (
    <div aria-hidden className={`xm-snow ${className}`}>
      {Array.from({ length: n }, (_, i) => {
        const sz = 2 + ((i * 37) % 4);
        return (
          <span
            key={i}
            style={{
              left: `${(i * 7919) % 100}%`,
              width: sz,
              height: sz,
              opacity: 0.45 + ((i * 17) % 5) / 10,
              ["--sx" as string]: `${((i * 29) % 60) - 30}px`,
              animationDuration: `${7 + ((i * 13) % 9)}s`,
              animationDelay: `${-((i * 31) % 100) / 10}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/** Božični sloj: razred html.xmas (paleta) in sneg izven iger/admina. Izklopljen = nič. */
export function ChristmasLayer() {
  const { live } = useXmasLive();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const inAdmin = path.startsWith("/admin");
  const showSnow = !path.startsWith("/igra/") && !path.startsWith("/advent");
  useEffect(() => {
    const root = document.documentElement;
    if (live && !inAdmin) root.classList.add("xmas");
    else root.classList.remove("xmas");
    return () => root.classList.remove("xmas");
  }, [live, inAdmin]);
  if (!live || inAdmin || !showSnow) return null;
  return <Snow className="xm-snow-fixed" />;
}
