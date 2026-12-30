import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/time";

/** Elapsed timer, tick every 500ms. Can be hidden. */
export function ElapsedTimer({
  startedAt,
  penaltyMs = 0,
  hidden,
}: {
  startedAt: number;
  penaltyMs?: number;
  hidden?: boolean;
}) {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  if (hidden) return null;
  const elapsed = Math.max(0, now - startedAt) + penaltyMs;
  return (
    <span className="tabular text-xs font-bold text-muted-foreground">
      {formatDuration(elapsed)}
    </span>
  );
}
