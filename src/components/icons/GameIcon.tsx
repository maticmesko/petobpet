import type { GameKey } from "@/lib/game-config";

interface Props {
  game: GameKey;
  size?: number;
  className?: string;
}

/**
 * Enotna družina ikonic. Vse imajo:
 *  - viewBox 44×44, zunanji zaobljen kvadrat (rx=10),
 *  - stroke-width 2.5 (currentColor = črno) brez gradientov in senc,
 *  - točno en barvni poudarek v var(--<igra>).
 *  Oblike so drzne in berljive tudi pri 40–50 px.
 */
export function GameIcon({ game, size = 44, className }: Props) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 44 44",
    className,
    "aria-hidden": true as const,
  };
  const Frame = (
    <rect
      x="1.25"
      y="1.25"
      width="41.5"
      height="41.5"
      rx="10"
      fill="white"
      stroke="currentColor"
      strokeWidth="2.5"
    />
  );

  switch (game) {
    case "povezave":
      // Štiri povezane točke.
      return (
        <svg {...props} fill="none">
          {Frame}
          <line x1="13" y1="13" x2="31" y2="13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="13" y1="13" x2="13" y2="31" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="31" y1="13" x2="31" y2="31" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="13" y1="31" x2="31" y2="31" stroke="var(--povezave)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="13" cy="13" r="3.5" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="31" cy="13" r="3.5" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="13" cy="31" r="3.5" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="31" cy="31" r="3.5" fill="var(--povezave)" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      );
    case "casovnica":
      // Vodoravna časovna os s petimi točkami; ena oranžna.
      return (
        <svg {...props} fill="none">
          {Frame}
          <line x1="8" y1="22" x2="36" y2="22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="10" cy="22" r="2.75" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="17" cy="22" r="2.75" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="24" cy="22" r="3.75" fill="var(--casovnica)" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="31" cy="22" r="2.75" fill="white" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="38" cy="22" r="2.75" fill="white" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      );
    case "vijuga":
      // Zavita pot, cela črta v rožnati; robna sidra črna.
      return (
        <svg {...props} fill="none">
          {Frame}
          <path
            d="M8 22 C 12 12, 16 32, 22 22 S 32 12, 36 22"
            stroke="var(--vijuga)"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="8" cy="22" r="2.75" fill="currentColor" />
          <circle cx="36" cy="22" r="2.75" fill="currentColor" />
        </svg>
      );
    case "odmev":
      // Zvočni val — pet palic, sredinske turkizne.
      return (
        <svg {...props} fill="none">
          {Frame}
          {[
            { x: 11, h: 10, c: "currentColor" },
            { x: 17, h: 18, c: "currentColor" },
            { x: 22, h: 26, c: "var(--odmev)" },
            { x: 27, h: 18, c: "var(--odmev)" },
            { x: 33, h: 10, c: "currentColor" },
          ].map((b, i) => (
            <rect
              key={i}
              x={b.x - 1.75}
              y={22 - b.h / 2}
              width="3.5"
              height={b.h}
              rx="1.75"
              fill={b.c}
            />
          ))}
        </svg>
      );
    case "planinka":
      // Gora z zeleno potjo do vrha.
      return (
        <svg {...props} fill="none">
          {Frame}
          <path
            d="M7 32 L 17 18 L 23 25 L 29 14 L 37 32 Z"
            fill="white"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M10 32 C 15 30, 19 27, 22 23 S 27 16, 29 14"
            stroke="var(--planinka)"
            strokeWidth="2.75"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case "flux":
      // Šestkotna celica z manjšo notranjo celico.
      return (
        <svg {...props} fill="none">
          {Frame}
          <polygon
            points="22,7 33,13.5 33,26.5 22,33 11,26.5 11,13.5"
            fill="white"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="22" cy="20" r="4.5" fill="var(--flux)" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
  }
}
