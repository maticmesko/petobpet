import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { getPromoConfig } from "@/lib/promo.functions";
import { DEFAULT_PROMO, isHalloweenLive } from "@/lib/promo-config";
import { getPuzzleDate } from "@/lib/time";

/**
 * Sezonski sloj Noči čarovnic. Ko je izklopljen, ne doda ničesar:
 * ni razreda na <html>, ni elementov — stran je natanko taka kot brez njega.
 */
export function HalloweenLayer() {
  const q = useQuery({ queryKey: ["promo"], queryFn: () => getPromoConfig(), staleTime: 60_000 });
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(getPuzzleDate()), []);
  const live = !!today && isHalloweenLive(q.data ?? DEFAULT_PROMO, today);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const inGame = path.startsWith("/igra/");
  const inAdmin = path.startsWith("/admin");

  useEffect(() => {
    const root = document.documentElement;
    if (live && !inAdmin) root.classList.add("halloween");
    else root.classList.remove("halloween");
    return () => root.classList.remove("halloween");
  }, [live, inAdmin]);

  if (!live || inAdmin) return null;

  return (
    <div aria-hidden className="hw-layer">
      {/* Pajek na nitki (zgoraj desno) */}
      <div className="hw-spider">
        <span className="hw-thread" />
        <svg viewBox="0 0 40 40" width="26" height="26">
          <g stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M14 18 L4 10 M14 21 L2 21 M14 24 L4 32 M15 27 L9 37" />
            <path d="M26 18 L36 10 M26 21 L38 21 M26 24 L36 32 M25 27 L31 37" />
          </g>
          <ellipse cx="20" cy="23" rx="7" ry="8" fill="currentColor" />
          <circle cx="20" cy="14" r="4.5" fill="currentColor" />
          <circle cx="18.3" cy="13.4" r="1" fill="var(--hw-glow)" />
          <circle cx="21.7" cy="13.4" r="1" fill="var(--hw-glow)" />
        </svg>
      </div>

      {/* Netopirji — le izven igre, da ne motijo reševanja */}
      {!inGame &&
        [0, 1, 2].map((i) => (
          <svg key={i} className={`hw-bat hw-bat-${i}`} viewBox="0 0 64 28" width="44" height="20">
            <path
              fill="currentColor"
              d="M32 9c2-4 3-6 3-6l1 4c3-1 6 0 8 3 3-4 9-6 16-4-3 2-4 5-4 8-3-2-7-2-9 1-2-2-5-2-7 0-2-1-5-1-8 3-3-4-6-4-8-3-2-2-5-2-7 0-2-3-6-3-9-1 0-3-1-6-4-8 7-2 13 0 16 4 2-3 5-4 8-3l1-4s1 2 3 6z"
            />
          </svg>
        ))}

      {/* Buča v kotu */}
      <svg className="hw-pumpkin" viewBox="0 0 64 60" width="54" height="50">
        <path d="M31 10c0-5 3-8 7-9-3 3-3 6-3 9z" fill="var(--hw-stem)" />
        <ellipse cx="20" cy="35" rx="15" ry="20" fill="var(--hw-orange)" />
        <ellipse cx="44" cy="35" rx="15" ry="20" fill="var(--hw-orange)" />
        <ellipse cx="32" cy="35" rx="13" ry="22" fill="var(--hw-orange-2)" />
        <g className="hw-face" fill="var(--hw-glow)">
          <path d="M19 28 l6 -6 l6 6z" />
          <path d="M33 28 l6 -6 l6 6z" />
          <path d="M16 39 q16 14 32 0 l-5 2 -3 -3 -4 4 -4 -4 -4 4 -4 -4 -3 3z" />
        </g>
      </svg>

      {/* Duhec, ki občasno priplava */}
      {!inGame && (
        <svg className="hw-ghost" viewBox="0 0 40 48" width="36" height="44">
          <path
            d="M20 2C10 2 4 10 4 20v24l6-5 5 5 5-5 5 5 5-5 6 5V20C36 10 30 2 20 2z"
            fill="var(--hw-ghost)"
          />
          <circle cx="14" cy="19" r="2.6" fill="var(--hw-ink)" />
          <circle cx="26" cy="19" r="2.6" fill="var(--hw-ink)" />
          <ellipse cx="20" cy="28" rx="3" ry="4" fill="var(--hw-ink)" />
        </svg>
      )}
    </div>
  );
}
