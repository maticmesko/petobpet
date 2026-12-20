import { Delete } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { KEY_ROWS } from "@/lib/crossword/engine";

/*
 * Zaslonska tipkovnica v slogu iPhona: bele tipke na sivi podlagi (v temnem
 * načinu sive na temni), vse črke enako široke, nad prstom se pokaže povečana
 * črka. Spodaj levo je tipka za menjavo smeri, spodaj desno brisanje.
 *
 * Širine kot na telefonu: vrstica ima prostor za 10 tipk; zgornji vrsti imata
 * po 9 črk (sredinsko), spodnja 7 črk + dve 1,5-krat širši posebni tipki.
 */
const GAP = 6;
const UNIT = `((100% - ${9 * GAP}px) / 10)`;
const LETTER_W = `calc(${UNIT})`;
const WIDE_W = `calc(${UNIT} * 1.5 + ${GAP / 2}px)`;

const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, Roboto, "Helvetica Neue", Arial, sans-serif';

const KEY_BASE =
  "relative flex h-[44px] items-center justify-center rounded-[6px] leading-none select-none touch-manipulation " +
  "[@media(max-height:640px)]:h-[38px] sm:h-[52px] " +
  "shadow-[0_1px_0_rgba(0,0,0,0.3)] dark:shadow-[0_1px_0_rgba(0,0,0,0.7)] disabled:opacity-40 " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground";
const LETTER_KEY = `${KEY_BASE} bg-white text-black dark:bg-[#6B6B6B] dark:text-white text-[23px] sm:text-[26px]`;
const SPECIAL_KEY =
  `${KEY_BASE} bg-[#ABB0BA] text-black dark:bg-[#464646] dark:text-white ` +
  "active:bg-white dark:active:bg-[#6B6B6B]";

type Dir = "H" | "V";

export function CrosswordKeyboard({
  onLetter,
  onDelete,
  onToggleDir,
  dir,
  canToggleDir,
  disabled,
  extraLetters = [],
}: {
  onLetter: (ch: string) => void;
  onDelete: () => void;
  onToggleDir: () => void;
  /** Smer trenutnega gesla (null, ko ni izbranega). */
  dir: Dir | null;
  canToggleDir: boolean;
  disabled?: boolean;
  /** Črke iz rešitve, ki jih na osnovni tipkovnici ni. */
  extraLetters?: string[];
}) {
  const [pressed, setPressed] = useState<string | null>(null);
  const rows = extraLetters.length
    ? [[...KEY_ROWS[0], ...extraLetters], KEY_ROWS[1], KEY_ROWS[2]]
    : KEY_ROWS;

  // Držanje tipke za brisanje briše naprej, kot na telefonu.
  const deleteRef = useRef(onDelete);
  deleteRef.current = onDelete;
  const hold = useRef<{ t?: number; i?: number }>({});
  const stopHold = () => {
    window.clearTimeout(hold.current.t);
    window.clearInterval(hold.current.i);
    hold.current = {};
  };
  useEffect(() => stopHold, []);
  useEffect(() => {
    if (disabled) {
      stopHold();
      setPressed(null);
    }
  }, [disabled]);

  const release = () => setPressed(null);

  return (
    <div
      className="select-none bg-[#D1D3D9] px-[3px] pt-2 dark:bg-[#2B2B2D]"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))", fontFamily: SYSTEM_FONT }}
      role="group"
      aria-label="Tipkovnica"
    >
      <div className="mx-auto w-full max-w-[560px]">
        {rows.map((row, ri) => (
          <div
            key={ri}
            className="flex justify-center [&:not(:last-child)]:mb-[11px] [@media(max-height:640px)]:[&:not(:last-child)]:mb-[8px]"
            style={{ gap: GAP }}
          >
            {ri === 2 && (
              <button
                type="button"
                disabled={disabled || !canToggleDir}
                onClick={onToggleDir}
                onMouseDown={(e) => e.preventDefault()}
                aria-label={`Zamenjaj smer${dir ? ` — zdaj ${dir === "H" ? "vodoravno" : "navpično"}` : ""}`}
                title="Zamenjaj smer"
                className={`${SPECIAL_KEY} gap-1`}
                style={{ flex: `0 0 ${WIDE_W}` }}
              >
                <DirArrow active={dir === "H"} />
                <DirArrow active={dir === "V"} vertical />
              </button>
            )}
            {row.map((ch) => (
              <button
                key={ch}
                type="button"
                disabled={disabled}
                onClick={() => onLetter(ch)}
                onPointerDown={() => setPressed(ch)}
                onPointerUp={release}
                onPointerLeave={release}
                onPointerCancel={release}
                onMouseDown={(e) => e.preventDefault()}
                aria-label={ch}
                className={LETTER_KEY}
                style={{ flex: `0 1 ${LETTER_W}`, minWidth: 0 } as CSSProperties}
              >
                {pressed === ch ? <KeyPreview>{ch}</KeyPreview> : ch}
              </button>
            ))}
            {ri === 2 && (
              <button
                type="button"
                disabled={disabled}
                onPointerDown={() => {
                  if (disabled) return;
                  stopHold();
                  deleteRef.current();
                  hold.current.t = window.setTimeout(() => {
                    hold.current.i = window.setInterval(() => deleteRef.current(), 90);
                  }, 450);
                }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                onMouseDown={(e) => e.preventDefault()}
                onContextMenu={(e) => e.preventDefault()}
                // Tipkovnica (Enter/preslednica na izbrani tipki) nima kazalca.
                onClick={(e) => {
                  if (e.detail === 0) onDelete();
                }}
                aria-label="Zbriši"
                title="Zbriši"
                className={SPECIAL_KEY}
                style={{ flex: `0 0 ${WIDE_W}` }}
              >
                <Delete className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Povečana črka nad prstom (kot na iPhonu): balon, ki se z vratom drži tipke. */
function KeyPreview({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-[-9px] right-[-9px] z-50 h-[calc(100%+54px)] [filter:drop-shadow(0_1px_3px_rgba(0,0,0,0.35))]"
    >
      <span className="absolute inset-x-0 top-0 flex h-[58px] items-center justify-center rounded-[10px] bg-white text-[36px] font-normal text-black dark:bg-[#6B6B6B] dark:text-white">
        {children}
      </span>
      <span className="absolute inset-x-[9px] bottom-0 top-[50px] rounded-b-[6px] bg-white dark:bg-[#6B6B6B]" />
    </span>
  );
}

/** Puščica za vodoravno/navpično; aktivna smer je polna, druga zbledela. */
function DirArrow({ active, vertical }: { active: boolean; vertical?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[19px] w-[19px] ${active ? "opacity-100" : "opacity-35"}`}
      style={vertical ? { transform: "rotate(90deg)" } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" />
    </svg>
  );
}
