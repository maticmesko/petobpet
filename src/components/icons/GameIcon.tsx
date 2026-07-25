import type { GameKey } from "@/lib/game-config";

interface Props {
  game: GameKey;
  size?: number;
  className?: string;
}

/** Enotni set ikonic za vse igre. Ozadje belo, tanka črna obroba, en barvni akcent iz igre. */
export function GameIcon({ game, size = 44, className }: Props) {
  const props = { width: size, height: size, viewBox: "0 0 44 44", className, "aria-hidden": true as const };
  switch (game) {
    case "povezave":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* four squares connected by lines with a violet accent */}
          <line x1="14" y1="14" x2="30" y2="14" stroke="currentColor" strokeWidth="2" />
          <line x1="14" y1="14" x2="14" y2="30" stroke="currentColor" strokeWidth="2" />
          <line x1="30" y1="14" x2="30" y2="30" stroke="currentColor" strokeWidth="2" />
          <line x1="14" y1="30" x2="30" y2="30" stroke="var(--povezave)" strokeWidth="2.5" />
          <rect x="10" y="10" width="8" height="8" rx="2" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <rect x="26" y="10" width="8" height="8" rx="2" fill="var(--povezave)" stroke="currentColor" strokeWidth="2.5" />
          <rect x="10" y="26" width="8" height="8" rx="2" fill="var(--povezave)" stroke="currentColor" strokeWidth="2.5" />
          <rect x="26" y="26" width="8" height="8" rx="2" fill="white" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      );
    case "casovnica":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* calendar */}
          <rect x="8" y="12" width="22" height="20" rx="2.5" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <line x1="8" y1="18" x2="30" y2="18" stroke="currentColor" strokeWidth="2.5" />
          <line x1="14" y1="9" x2="14" y2="14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="24" y1="9" x2="24" y2="14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="12" y="22" width="4" height="4" rx="0.5" fill="currentColor" />
          <rect x="18" y="22" width="4" height="4" rx="0.5" fill="currentColor" />
          {/* clock corner */}
          <circle cx="32" cy="30" r="6.5" fill="var(--casovnica)" stroke="currentColor" strokeWidth="2.5" />
          <line x1="32" y1="30" x2="32" y2="26.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="30" x2="34.5" y2="30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "vijuga":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* wavy line, pink middle */}
          <path
            d="M7 22 C 11 12, 15 32, 19 22 S 27 12, 30 22 S 36 32, 37 22"
            stroke="var(--vijuga)"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="7" cy="22" r="2.5" fill="currentColor" />
          <circle cx="37" cy="22" r="2.5" fill="currentColor" />
        </svg>
      );
    case "planinka":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* mountain outline */}
          <path
            d="M6 32 L 16 18 L 22 26 L 28 14 L 38 32 Z"
            fill="white"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* green trail */}
          <path
            d="M10 32 C 14 30, 18 28, 20 24 S 26 18, 28 14"
            stroke="var(--planinka)"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="28" cy="14" r="2.2" fill="var(--planinka)" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "odmev":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* audio waveform — dark violet in the middle */}
          {[
            { x: 8, h: 6, c: "currentColor" },
            { x: 12, h: 12, c: "currentColor" },
            { x: 16, h: 18, c: "var(--odmev)" },
            { x: 20, h: 24, c: "var(--odmev)" },
            { x: 24, h: 24, c: "var(--odmev)" },
            { x: 28, h: 18, c: "var(--odmev)" },
            { x: 32, h: 12, c: "currentColor" },
            { x: 36, h: 6, c: "currentColor" },
          ].map((b, i) => (
            <rect key={i} x={b.x - 1.5} y={22 - b.h / 2} width="3" height={b.h} rx="1.5" fill={b.c} />
          ))}
        </svg>
      );
    case "flux":
      return (
        <svg {...props} fill="none">
          <rect x="1.25" y="1.25" width="41.5" height="41.5" rx="10" fill="white" stroke="currentColor" strokeWidth="2.5" />
          {/* hex grid */}
          <polygon points="22,7 33,13.5 33,26.5 22,33 11,26.5 11,13.5" fill="var(--flux-soft)" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="22" cy="20" r="4.5" fill="var(--flux)" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
  }
}
