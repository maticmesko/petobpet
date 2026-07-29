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
import { FluxDemo } from "./demos/FluxDemo";

export type ExplainerMode = "firstVisit" | "help";

/**
 * Celozaslonski interaktivni uvod v igro.
 * Prava igra se ne začne (in ura ne teče), dokler je odprt.
 */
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

  const cta = mode === "help" ? "Nazaj k igri" : "Začni igro →";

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
    case "flux":
      demo = <FluxDemo color={color} onSolved={() => handleSolved()} />;
      break;
  }

  const node = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Kako se igra ${game.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-background"
    >
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-md md:max-w-2xl px-5 md:px-8 pt-5 pb-6">
          <div className="flex items-baseline justify-between eyebrow">
            <span className="text-muted-foreground">Kako se igra</span>
            <button
              onClick={onClose}
              aria-label="Zapri"
              className="text-muted-foreground hover:text-foreground"
            >
              Zapri ✕
            </button>
          </div>

          <header className="mt-4 border-t border-b border-foreground py-4">
            <div className="flex items-center gap-3">
              <GameIcon game={game.key} size={40} className="text-foreground shrink-0" />
              <div className="min-w-0">
                <div className="eyebrow" style={{ color }}>{game.name}</div>
                <h2 className="font-serif text-3xl font-black tracking-tight leading-none">
                  {copy.intro}
                </h2>
              </div>
            </div>
          </header>

          <div className="mt-6">{demo}</div>

          {solved && (
            <div className="mt-6 space-y-2 animate-fade-in border-t border-border pt-4">
              {successMsg && (
                <div className="eyebrow" style={{ color }}>{successMsg}</div>
              )}
              <p className="text-sm leading-snug">{copy.successExplain}</p>
              {copy.smallNote && (
                <p className="text-xs leading-snug text-muted-foreground">{copy.smallNote}</p>
              )}
            </div>
          )}

          <ol className="mt-6 divide-y divide-border border-t border-b border-border">
            {copy.rules.map((rule, i) => (
              <li key={i} className="flex items-baseline gap-4 py-3">
                <span className="eyebrow tabular-nums text-muted-foreground w-6 shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-sm leading-snug">{rule}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div
        className="border-t border-foreground bg-background px-5 md:px-8 pt-4"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto w-full max-w-md md:max-w-2xl">
          <button
            onClick={onStartGame}
            className="w-full border-2 border-foreground bg-foreground text-background py-3 eyebrow"
          >
            {cta}
          </button>
          {mode === "firstVisit" && (
            <button
              onClick={onStartGame}
              className="mt-3 w-full text-center eyebrow text-muted-foreground hover:text-foreground"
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
