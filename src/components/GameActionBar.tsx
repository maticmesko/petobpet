import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useGameViewport } from "@/lib/game-viewport";
import { HintButton, useHintApi } from "@/lib/game-hint";

/**
 * Spodnja akcijska vrstica. Znotraj GameShell se portalira v fiksno nogo,
 * zato ostane vidna, kakorkoli igralec drsa. Ostane nad Safarijevo spodnjo
 * vrstico dank env(safe-area-inset-bottom).
 */
export function GameActionBar({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) {
  const { footer } = useGameViewport();
  const hintApi = useHintApi();

  // Gumb NAMIG prikazujemo tu, zato ga glava ne ponavlja.
  useEffect(() => {
    hintApi.claim(true);
    return () => hintApi.claim(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const content = (
    <div
      className="px-4 sm:px-5 md:px-8 pt-2 bg-background"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      {hint && <div className="mb-2 text-center text-xs text-muted-foreground">{hint}</div>}
      <div className="flex items-stretch gap-2 border-t border-border pt-3">
        <HintButton api={hintApi} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );

  if (footer) {
    return createPortal(
      <div className="mx-auto w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-5xl xl:max-w-6xl">
        {content}
      </div>,
      footer,
    );
  }

  // Zasilna različica (izven GameShell): klasična sticky vrstica.
  return <div className="sticky bottom-0 z-40 mt-4 -mx-5 md:-mx-8">{content}</div>;
}
