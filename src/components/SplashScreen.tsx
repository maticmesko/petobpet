import { useEffect, useState } from "react";
import { DAILY_GAME_KEYS } from "@/lib/game-config";

/**
 * Full-screen splash shown for a maximum of 2s on every mount.
 * Peterček petih barvnih črtic (staggered pulse) namesto klasičnega progress traku.
 */
export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  useEffect(() => {
    const start = setTimeout(() => setFading(true), 1700);
    const done = setTimeout(() => setVisible(false), 2000);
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
