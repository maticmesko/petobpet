import { useEffect, useState } from "react";
import { formatCountdown, msUntilNextRelease } from "@/lib/time";

export function CountdownTimer() {
  const [ms, setMs] = useState<number>(() => msUntilNextRelease());
  useEffect(() => {
    setMs(msUntilNextRelease());
    const t = setInterval(() => setMs(msUntilNextRelease()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular font-bold">{formatCountdown(ms)}</span>;
}
