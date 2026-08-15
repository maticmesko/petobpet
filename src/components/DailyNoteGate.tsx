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
  // Med nalaganjem slike/misli ne prikaži igre prezgodaj v napačnem stanju.
  if (dismissed || (visual.isFetched && !content && (visual.data || note.isFetched)))
    return <>{children}</>;
  if (!content) return <>{children}</>;

  const settleOpacity = settled ? 0.82 : 1;

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={close}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && close()}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-background px-6 cursor-pointer select-none"
        style={{
          opacity: visible ? 1 : 0,
          transition: "opacity 700ms ease-out",
        }}
      >
        {content.kind === "image" ? (
          <div className="mx-auto w-full max-w-lg text-center">
            {content.data.occasion && (
              <div className="eyebrow text-muted-foreground tracking-widest uppercase text-[11px]">
                {content.data.occasion}
              </div>
            )}
            <img
              src={content.data.url}
              alt={content.data.alt ?? "Slika dneva"}
              className="mt-5 mx-auto max-h-[62vh] w-auto max-w-full object-contain"
              style={{
                opacity: visible ? settleOpacity : 0,
                transform: visible ? "scale(1)" : "scale(0.985)",
                transition:
                  "opacity 2200ms ease-out 150ms, transform 2600ms ease-out 150ms",
              }}
            />
            {content.data.caption && (
              <p
                className="mt-4 font-serif text-base italic text-muted-foreground"
                style={{
                  opacity: visible ? 0.9 : 0,
                  transition: "opacity 1600ms ease-out 600ms",
                }}
              >
                {content.data.caption}
              </p>
            )}
            <div
              className="mt-8 eyebrow text-muted-foreground"
              style={{
                opacity: visible ? 0.6 : 0,
                transition: "opacity 1200ms ease-out 1400ms",
              }}
            >
              Dotakni se za nadaljevanje →
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-md text-center">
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
