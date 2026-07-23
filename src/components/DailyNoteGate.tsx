import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getEditorialNote } from "@/lib/games.functions";

/**
 * Fade-in overlay z uredniško mislijo dneva.
 * Prikaže se enkrat na dan pred vsako uganko (per-game v localStorage).
 * Uporabnik z dotikom nadaljuje na igro.
 */
export function DailyNoteGate({
  date,
  gameKey,
  children,
}: {
  date: string;
  gameKey: string;
  children: React.ReactNode;
}) {
  const storageKey = `top5-note-seen:${date}:${gameKey}`;
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(true);
    }
  }, [storageKey]);

  const note = useQuery({
    queryKey: ["editorial-note", date],
    queryFn: () => getEditorialNote({ data: { date } }),
    staleTime: 60 * 60 * 1000,
    enabled: dismissed === false,
  });

  useEffect(() => {
    if (dismissed === false && note.data) {
      const t = setTimeout(() => setVisible(true), 40);
      return () => clearTimeout(t);
    }
  }, [dismissed, note.data]);

  function close() {
    setVisible(false);
    try { window.localStorage.setItem(storageKey, "1"); } catch { /* noop */ }
    setTimeout(() => setDismissed(true), 350);
  }

  if (dismissed === null) return null;
  if (dismissed || !note.data) return <>{children}</>;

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
        <div className="mx-auto max-w-md text-center">
          {note.data.occasion && (
            <div className="eyebrow text-muted-foreground tracking-widest uppercase text-[11px]">
              {note.data.occasion}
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
            {note.data.note}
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
      </div>
      <div aria-hidden style={{ visibility: "hidden" }}>{children}</div>
    </>
  );
}
