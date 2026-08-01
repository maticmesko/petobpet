import { useEffect, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { InteractiveGameExplainer, type ExplainerMode } from "./explainer/InteractiveGameExplainer";

/**
 * Tutorial se NIKOLI ne odpre samodejno — samo na zahtevo uporabnika
 * (gumb "Kako igrati" oz. globalni `top5:explainer-reopen` event).
 */
export function GameExplainer({ game, onStart }: { game: GameMeta; onStart: () => void }) {
  const [mode, setMode] = useState<ExplainerMode | null>(null);

  useEffect(() => {
    onStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.key]);

  useEffect(() => {
    function reopen(e: Event) {
      const detail = (e as CustomEvent).detail as { game?: string } | undefined;
      if (!detail || detail.game === game.key) setMode("help");
    }
    window.addEventListener("top5:explainer-reopen", reopen as EventListener);
    return () => window.removeEventListener("top5:explainer-reopen", reopen as EventListener);
  }, [game.key]);

  if (!mode) return null;

  return (
    <InteractiveGameExplainer
      game={game}
      mode={mode}
      onClose={() => setMode(null)}
      onStartGame={() => setMode(null)}
    />
  );
}

