import { useEffect, useState } from "react";
import { formatCountdown, msUntilNextRelease } from "@/lib/time";

export function CountdownTimer() {
  // Start with null so SSR and first client render match; hydrate after mount.
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = setInterval(() => setMs(msUntilNextRelease()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular font-bold text-2xl font-serif tracking-tight">{ms === null ? "--:--:--" : formatCountdown(ms)}</span>;
}
