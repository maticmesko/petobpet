import { useEffect, useState } from "react";

/**
 * Predogled prikaza slike dneva — enaka animacija in postavitev kot v DailyNoteGate.
 */
export function DailyVisualPreview({
  url,
  alt,
  caption,
  occasion,
  onClose,
}: {
  url: string;
  alt?: string | null;
  caption?: string | null;
  occasion?: string | null;
  onClose: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 40);
    const s = setTimeout(() => setSettled(true), 2600);
    return () => {
      clearTimeout(t);
      clearTimeout(s);
    };
  }, []);

  function replay() {
    setVisible(false);
    setSettled(false);
    setTimeout(() => setVisible(true), 120);
    setTimeout(() => setSettled(true), 2700);
  }

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 p-4 flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between text-xs text-white/80">
          <span className="font-bold uppercase tracking-widest">Predogled</span>
          <div className="flex gap-3">
            <button onClick={replay} className="underline">
              Ponovi animacijo
            </button>
            <button onClick={onClose} className="underline">
              Zapri
            </button>
          </div>
        </div>

        <div className="mt-2 relative overflow-hidden rounded-[28px] border border-white/20 bg-background aspect-[9/16]">
          <div
            role="button"
            tabIndex={0}
            onClick={onClose}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClose()}
            className="absolute inset-0 select-none cursor-pointer"
            style={{ opacity: visible ? 1 : 0, transition: "opacity 700ms ease-out" }}
          >
            <img
              src={url}
              alt={alt ?? "Slika dneva"}
              className="w-full h-full object-contain pointer-events-none"
              style={{
                opacity: visible ? (settled ? 0.82 : 1) : 0,
                transform: visible ? "scale(1)" : "scale(1.02)",
                transition: "opacity 2200ms ease-out 150ms, transform 2600ms ease-out 150ms",
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/60 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/75 via-black/35 to-transparent"
            />
            {occasion && (
              <div
                className="absolute top-5 left-0 right-0 text-center eyebrow text-white tracking-widest uppercase text-[10px]"
                style={{
                  opacity: visible ? 1 : 0,
                  transition: "opacity 1200ms ease-out 400ms",
                  textShadow: "0 1px 12px rgba(0,0,0,0.7)",
                }}
              >
                {occasion}
              </div>
            )}
            {caption && (
              <p
                className="absolute bottom-12 left-0 right-0 px-6 text-center font-serif text-base italic text-white"
                style={{
                  opacity: visible ? 1 : 0,
                  transition: "opacity 1600ms ease-out 600ms",
                  textShadow: "0 1px 14px rgba(0,0,0,0.75)",
                }}
              >
                {caption}
              </p>
            )}
            <div
              className="absolute bottom-4 left-0 right-0 text-center eyebrow text-white/90 text-[10px] tracking-widest uppercase"
              style={{
                opacity: visible ? 1 : 0,
                transition: "opacity 1200ms ease-out 1400ms",
                textShadow: "0 1px 12px rgba(0,0,0,0.7)",
              }}
            >
              Dotakni se za nadaljevanje →
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
