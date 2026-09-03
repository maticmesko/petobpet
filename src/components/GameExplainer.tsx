import { useEffect, useState } from "react";
import { isDailyGame, type GameKey, type GameMeta } from "@/lib/game-config";
import { HowToStory } from "./story/HowToStory";

/**
 * Tutorial se NIKOLI ne odpre samodejno — samo na zahtevo uporabnika
 * (gumb "Kako igrati" oz. globalni `top5:explainer-reopen` event).
 * Odpre vodeno zgodbo in skoči na del za to igro.
 */
const STORY_SEEN_KEY = "top5ob5.howto-story.v1";

export function GameExplainer({ game, onStart }: { game: GameMeta; onStart: () => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    onStart();
    // Prvi vstop v katerokoli igro: enkrat pokažemo vodeno predstavitev te igre.
    try {
      if (!localStorage.getItem(STORY_SEEN_KEY)) {
        localStorage.setItem(STORY_SEEN_KEY, "1");
        setOpen(true);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.key]);


  useEffect(() => {
    function reopen(e: Event) {
      const detail = (e as CustomEvent).detail as { game?: string } | undefined;
      if (!detail || detail.game === game.key) setOpen(true);
    }
    window.addEventListener("top5:explainer-reopen", reopen as EventListener);
    return () => window.removeEventListener("top5:explainer-reopen", reopen as EventListener);
  }, [game.key]);

  if (!open) return null;

  const startAt: GameKey | undefined = isDailyGame(game.key) ? game.key : undefined;

  return (
    <HowToStory
      startAt={startAt}
      single={Boolean(startAt)}
      onClose={() => setOpen(false)}
      onFinish={() => setOpen(false)}
    />
  );
}

