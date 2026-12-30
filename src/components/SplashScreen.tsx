import { useEffect, useLayoutEffect, useState } from "react";

const SEEN = "t5:splash";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
import { DAILY_GAME_KEYS } from "@/lib/game-config";

/**
 * Uvodni zaslon: samo ob prvem odprtju v seji in največ 1,2 s.
 * Peterček petih barvnih črtic (staggered pulse) namesto klasičnega progress traku.
 */
export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  // Ob vnovičnem nalaganju v isti seji ga skrijemo, še preden se izriše.
  useIsoLayoutEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN)) setVisible(false);
      else sessionStorage.setItem(SEEN, "1");
    } catch {
      /* zasebni način */
    }
  }, []);
  useEffect(() => {
    const start = setTimeout(() => setFading(true), 900);
    const done = setTimeout(() => setVisible(false), 1200);
    return () => {
      clearTimeout(start);
      clearTimeout(done);
    };
  }, []);
  if (!visible) return null;
  return (
    <div
      aria-hidden
      data-splash
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background transition-opacity duration-300 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-6">
        <h1 className="font-serif text-6xl md:text-8xl lg:text-9xl font-black tracking-tight leading-[0.95]">
          Top5<span className="italic font-normal">ob</span>5
        </h1>
        <div className="flex items-center" style={{ gap: "10px" }}>
          {DAILY_GAME_KEYS.map((key, i) => (
            <span
              key={key}
              style={{
                width: "28px",
                height: "4px",
                borderRadius: "2px",
                backgroundColor: `var(--${key})`,
                animation: "splash-pulse 1.4s ease-in-out infinite",
                animationDelay: `${i * 120}ms`,
              }}
            />
          ))}
        </div>
      </div>
      <style>{`@keyframes splash-pulse { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }`}</style>
    </div>
  );
}
