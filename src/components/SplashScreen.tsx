import { useEffect, useState } from "react";
import { BrandBars } from "@/components/BrandBars";

/**
 * Full-screen splash shown for a maximum of 2s on every mount.
 * The logo mirrors the homepage masthead typography.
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
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background transition-opacity duration-300 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-5">
        <h1 className="font-serif text-6xl md:text-8xl lg:text-9xl font-black tracking-tight leading-[0.95]">
          Top5<span className="italic font-normal">ob</span>5
        </h1>
        <BrandBars variant="static" size="lg" />
        <div className="h-[3px] w-16 md:w-24 overflow-hidden bg-muted rounded-full mt-2">
          <div className="h-full w-1/3 bg-foreground animate-[splash-slide_1.6s_ease-in-out_infinite]" />
        </div>
      </div>
      <style>{`@keyframes splash-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }`}</style>
    </div>
  );
}

