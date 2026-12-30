import { useState, type ReactNode } from "react";
import { GameViewportContext } from "@/lib/game-viewport";

/** Fixed controls, naturally scrolling full-size puzzle content. */
export function GameFrame({
  header,
  children,
  accent,
}: {
  header: ReactNode;
  children: ReactNode;
  accent?: string;
}) {
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  return (
    <main
      className="game-presentation flex h-[100dvh] flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] text-foreground"
      style={accent ? { ["--game-accent" as string]: `var(--${accent})` } : undefined}
    >
      <div className="shrink-0">{header}</div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <GameViewportContext.Provider value={{ footer, height: 0, width: 0, short: false }}>
          {children}
        </GameViewportContext.Provider>
      </div>
      <div ref={setFooter} className="shrink-0 bg-background" />
    </main>
  );
}
