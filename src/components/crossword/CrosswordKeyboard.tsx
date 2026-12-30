import { Delete } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { KEY_ROWS } from "@/lib/crossword/engine";

/*
 * Zaslonska tipkovnica v slogu Top5ob5 (kremna podlaga, tipke z obrobo, krepke
 * črke) z razporeditvijo kot na telefonu: vse črke enako široke, vse tri vrste
 * enako dolge. Vrstica ima prostor za 11 tipk; spodnja ima 7 črk in dve dvojno
 * široki tipki — levo menjava smeri, desno brisanje. Ob pritisku se nad prstom
 * pokaže povečana črka.
 */
const GAP = 4;
const UNIT = `((100% - ${10 * GAP}px) / 11)`;
const LETTER_W = `calc(${UNIT})`;
const WIDE_W = `calc(${UNIT} * 2 + ${GAP}px)`;

const KEY_BASE =
  "relative flex h-11 items-center justify-center border border-border bg-card font-sans leading-none " +
  "select-none touch-manipulation transition-colors disabled:opacity-40 " +
  "[@media(max-height:640px)]:h-10 sm:h-12 " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground";
const LETTER_KEY = `${KEY_BASE} font-bold text-lg sm:text-xl`;
const SPECIAL_KEY = `${KEY_BASE} text-muted-foreground active:bg-muted`;
const RADIUS: CSSProperties = { borderRadius: "var(--r-sm)" };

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
      className="select-none border-t border-border bg-background px-1.5 pt-2"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
      role="group"
      aria-label="Tipkovnica"
    >
      <div className="mx-auto w-full max-w-md sm:max-w-lg">
        {rows.map((row, ri) => (
          <div
            key={ri}
            className="flex justify-center [&:not(:last-child)]:mb-1.5"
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
                className={`${SPECIAL_KEY} flex-col gap-0.5`}
                style={{ ...RADIUS, flex: `0 0 ${WIDE_W}` }}
              >
                <span className="flex items-center gap-1 text-foreground">
                  <DirArrow active={dir === "H"} />
                  <DirArrow active={dir === "V"} vertical />
                </span>
                <span className="text-[9px] font-bold uppercase leading-none tracking-wide">
                  Smer
                </span>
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
                className={`${LETTER_KEY} ${pressed === ch ? "bg-muted" : ""}`}
                style={{ ...RADIUS, flex: `0 1 ${LETTER_W}`, minWidth: 0 }}
              >
                {ch}
                {pressed === ch && <KeyPreview>{ch}</KeyPreview>}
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
                className={`${SPECIAL_KEY} flex-col gap-0.5`}
                style={{ ...RADIUS, flex: `0 0 ${WIDE_W}` }}
              >
                <Delete className="h-4 w-4" aria-hidden />
                <span className="text-[9px] font-bold uppercase leading-none tracking-wide">
                  Zbriši
                </span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Povečana črka nad prstom, v barvah tipk. */
function KeyPreview({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-50 flex h-[52px] min-w-[46px] -translate-x-1/2 items-center justify-center border border-border bg-card px-2 font-sans text-[30px] font-bold text-foreground shadow-[0_4px_14px_rgba(0,0,0,0.18)]"
      style={RADIUS}
    >
      {children}
    </span>
  );
}

/** Puščica za vodoravno/navpično; aktivna smer je polna, druga zbledela. */
function DirArrow({ active, vertical }: { active: boolean; vertical?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 ${active ? "opacity-100" : "opacity-30"}`}
      style={vertical ? { transform: "rotate(90deg)" } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.6 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" />
    </svg>
  );
}
