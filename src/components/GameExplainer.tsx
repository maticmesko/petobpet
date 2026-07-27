import { useEffect, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { InteractiveGameExplainer, type ExplainerMode } from "./explainer/InteractiveGameExplainer";
import { explainerStorageKey } from "./explainer/tutorials";

/**
 * First-visit "Kako se igra" gate. Uses versioned per-game localStorage keys.
 * Also listens for a global `top5:explainer-reopen` event to re-open in help mode.
 */
export function GameExplainer({ game, onStart }: { game: GameMeta; onStart: () => void }) {
  const [mode, setMode] = useState<ExplainerMode | null>(null);

  useEffect(() => {
    let seen = false;
    try { seen = !!localStorage.getItem(explainerStorageKey(game.key)); } catch { /* noop */ }
    if (!seen) setMode("firstVisit");
    else onStart();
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

  function close() {
    if (mode === "firstVisit") {
      try { localStorage.setItem(explainerStorageKey(game.key), "1"); } catch { /* noop */ }
      onStart();
    }
    setMode(null);
  }

  return (
    <InteractiveGameExplainer
      game={game}
      mode={mode}
      onClose={close}
      onStartGame={close}
    />
  );
}
