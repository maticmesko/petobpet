import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getEditorialNote, getDailyVisual } from "@/lib/games.functions";

/**
 * Fade-in overlay z uredniško mislijo dneva — ali s sliko dneva,
 * če je za ta datum v adminu naložena (slika ima prednost pred mislijo).
 * Prikaže se enkrat na dan pred vsako uganko. Uporabnik z dotikom nadaljuje.
 */
export function DailyNoteGate({
  date,
  children,
}: {
  date: string;
  children: React.ReactNode;
}) {
  // Enkrat na dan (ne per-game).
  const storageKey = `top5-note-seen:${date}`;
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(true);
    }
  }, [storageKey]);

  const visual = useQuery({
    queryKey: ["daily-visual", date],
    queryFn: () => getDailyVisual({ data: { date } }),
    staleTime: 60 * 60 * 1000,
    enabled: dismissed === false,
  });

  const note = useQuery({
    queryKey: ["editorial-note", date],
    queryFn: () => getEditorialNote({ data: { date } }),
    staleTime: 60 * 60 * 1000,
    enabled: dismissed === false && visual.isFetched && !visual.data,
  });

  const content = visual.data
    ? ({ kind: "image" as const, data: visual.data })
    : note.data
      ? ({ kind: "note" as const, data: note.data })
      : null;

  useEffect(() => {
    if (dismissed === false && content) {
      const t = setTimeout(() => setVisible(true), 40);
      // Ko doseže maksimum, se počasi in komaj zaznavno spusti nazaj.
      const s = setTimeout(() => setSettled(true), 2600);
      return () => {
        clearTimeout(t);
        clearTimeout(s);
      };
    }
  }, [dismissed, content]);

  function close() {
    setVisible(false);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      /* noop */
    }
    setTimeout(() => setDismissed(true), 350);
  }

  if (dismissed === null) return null;
  if (dismissed || !content) return <>{children}</>;

  const settleOpacity = settled ? 0.82 : 1;

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={close}
        onPointerUp={close}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && close()}
        data-daily-visual
        className="fixed inset-0 z-[100] flex items-center justify-center bg-background cursor-pointer select-none"
        style={{
          opacity: visible ? 1 : 0,
          transition: "opacity 700ms ease-out",
        }}
      >
        {content.kind === "image" ? (
          <div className="relative w-full h-full">
            <img
              src={content.data.url}
              alt={content.data.alt ?? "Slika dneva"}
              className="w-full h-full object-contain pointer-events-none"
              style={{
                opacity: visible ? settleOpacity : 0,
                transform: visible ? "scale(1)" : "scale(1.02)",
                transition:
                  "opacity 2200ms ease-out 150ms, transform 2600ms ease-out 150ms",
              }}
            />
            {/* Zatemnitvena sloja, da je besedilo vedno berljivo */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/75 via-black/35 to-transparent"
            />
            {content.data.occasion && (
              <div
                className="pointer-events-none absolute top-[max(1.5rem,env(safe-area-inset-top))] left-0 right-0 px-6 text-center eyebrow text-white tracking-widest uppercase text-[11px]"
                style={{
                  opacity: visible ? 1 : 0,
                  transition: "opacity 1200ms ease-out 400ms",
                  textShadow: "0 1px 12px rgba(0,0,0,0.7)",
                }}
              >
                {content.data.occasion}
              </div>
            )}
            {content.data.caption && (
              <p
                className="pointer-events-none absolute bottom-20 left-0 right-0 px-8 text-center font-serif text-lg italic text-white"
                style={{
                  opacity: visible ? 1 : 0,
                  transition: "opacity 1600ms ease-out 600ms",
                  textShadow: "0 1px 14px rgba(0,0,0,0.75)",
                }}
              >
                {content.data.caption}
              </p>
            )}
            <div
              className="pointer-events-none absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-0 right-0 text-center eyebrow text-white/90 text-[11px] tracking-widest uppercase"
              style={{
                opacity: visible ? 1 : 0,
                transition: "opacity 1200ms ease-out 1400ms",
                textShadow: "0 1px 12px rgba(0,0,0,0.7)",
              }}
            >
              Dotakni se za nadaljevanje →
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-md text-center px-6">
            {content.data.occasion && (
              <div className="eyebrow text-muted-foreground tracking-widest uppercase text-[11px]">
                {content.data.occasion}
              </div>
            )}
            <p
              className="mt-6 font-serif text-3xl leading-[1.15] font-medium text-foreground"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? "translateY(0)" : "translateY(8px)",
                transition: "opacity 900ms ease-out 200ms, transform 900ms ease-out 200ms",
              }}
            >
              {content.data.note}
            </p>
            <div
              className="mt-10 eyebrow text-muted-foreground"
              style={{
                opacity: visible ? 0.6 : 0,
                transition: "opacity 1200ms ease-out 900ms",
              }}
            >
              Dotakni se za nadaljevanje →
            </div>
          </div>
        )}
      </div>
      <div aria-hidden style={{ visibility: "hidden" }}>{children}</div>
    </>
  );
}
