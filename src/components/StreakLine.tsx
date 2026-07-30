import { useEffect, useState } from "react";
import { readStreakMirror } from "@/lib/streak-client";

/** Diskreten napis "NIZ · X DNI" na zaključnih zaslonih. */
export function StreakLine({ className }: { className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const m = readStreakMirror();
    if (m) setN(m.current);
    function onState(e: Event) {
      setN(((e as CustomEvent).detail as { current: number }).current);
    }
    window.addEventListener("top5:streak-state", onState as EventListener);
    return () => window.removeEventListener("top5:streak-state", onState as EventListener);
  }, []);
  if (n <= 0) return null;
  return (
    <div className={`eyebrow text-muted-foreground ${className ?? ""}`}>
      NIZ · {n === 1 ? "1 DAN" : `${n} DNI`}
    </div>
  );
}
