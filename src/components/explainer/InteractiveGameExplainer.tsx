import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameMeta } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { GAME_TUTORIALS } from "./tutorials";
import { PovezaveDemo } from "./demos/PovezaveDemo";
import { CasovnicaDemo } from "./demos/CasovnicaDemo";
import { VijugaDemo } from "./demos/VijugaDemo";
import { PlaninkaDemo } from "./demos/PlaninkaDemo";
import { OdmevDemo } from "./demos/OdmevDemo";

export type ExplainerMode = "firstVisit" | "help";

export function InteractiveGameExplainer({
  game,
  mode,
  onClose,
  onStartGame,
}: {
  game: GameMeta;
  mode: ExplainerMode;
  onClose: () => void;
  onStartGame: () => void;
}) {
  const color = `var(--${game.color})`;
  const soft = `var(--${game.color}-soft)`;
  const copy = GAME_TUTORIALS[game.key];
  const [solved, setSolved] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Focus + Escape
  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevActive?.focus?.();
    };
  }, [onClose]);

  function handleSolved(msg?: string) {
    setSolved(true);
    if (msg) setSuccessMsg(msg);
  }

  const cta = mode === "help" ? "Nazaj k igri" : "Na današnjo uganko →";

  let demo: React.ReactNode = null;
  switch (game.key) {
    case "povezave":
      demo = <PovezaveDemo color={color} soft={soft} onSolved={(label) => handleSolved(`${label} ✓`)} />;
      break;
    case "casovnica":
      demo = <CasovnicaDemo color={color} onSolved={() => handleSolved()} />;
      break;
    case "vijuga":
      demo = <VijugaDemo color={color} onSolved={() => handleSolved()} />;
      break;
    case "planinka":
      demo = <PlaninkaDemo color={color} onSolved={() => handleSolved()} />;
      break;
    case "odmev":
      demo = <OdmevDemo color={color} onSolved={() => handleSolved()} />;
      break;
    default:
      demo = <div className="text-sm text-muted-foreground">{copy.intro}</div>;
  }

  const node = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Kako se igra ${game.name}`}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-card sm:rounded-3xl rounded-t-3xl flex flex-col overflow-hidden"
        style={{ maxHeight: "min(92dvh, 780px)" }}
      >
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-3">
          <div className="flex items-start gap-3">
            <GameIcon game={game.key} size={44} className="text-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
                Kako se igra
              </div>
              <h2 className="font-serif text-2xl font-black tracking-tight leading-tight">
                {game.name}
              </h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Zapri"
              className="grid h-11 w-11 -mr-2 -mt-2 place-items-center text-muted-foreground hover:text-foreground"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <p className="mt-3 text-sm leading-snug text-foreground">{copy.intro}</p>

          <div className="mt-4">{demo}</div>

          {solved && (
            <div className="mt-4 space-y-2 animate-in fade-in duration-200">
              {successMsg && (
                <div className="text-xs font-bold uppercase tracking-widest" style={{ color }}>
                  {successMsg}
                </div>
              )}
              <p className="text-sm leading-snug">{copy.successExplain}</p>
              {copy.smallNote && (
                <p className="text-xs leading-snug text-muted-foreground">{copy.smallNote}</p>
              )}
            </div>
          )}
        </div>

        <div
          className="border-t border-border bg-card px-5 pt-3"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <button
            onClick={onStartGame}
            className="w-full h-14 rounded-2xl text-[16px] font-bold text-white"
            style={{ backgroundColor: color }}
          >
            {cta}
          </button>
          {mode === "firstVisit" && (
            <button
              onClick={onStartGame}
              className="mt-2 w-full text-center text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              Preskoči
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(node, document.body);
}
