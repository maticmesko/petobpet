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
            className="absolute inset-0 select-none"
            style={{ opacity: visible ? 1 : 0, transition: "opacity 700ms ease-out" }}
          >
            <img
              src={url}
              alt={alt ?? "Slika dneva"}
              className="w-full h-full object-contain"
              style={{
                opacity: visible ? (settled ? 0.82 : 1) : 0,
                transform: visible ? "scale(1)" : "scale(1.02)",
                transition: "opacity 2200ms ease-out 150ms, transform 2600ms ease-out 150ms",
              }}
            />
            {occasion && (
              <div
                className="absolute top-5 left-0 right-0 text-center eyebrow text-foreground/80 tracking-widest uppercase text-[10px]"
                style={{ opacity: visible ? 1 : 0, transition: "opacity 1200ms ease-out 400ms" }}
              >
                {occasion}
              </div>
            )}
            {caption && (
              <p
                className="absolute bottom-12 left-0 right-0 px-6 text-center font-serif text-sm italic text-foreground/90"
                style={{ opacity: visible ? 0.95 : 0, transition: "opacity 1600ms ease-out 600ms" }}
              >
                {caption}
              </p>
            )}
            <div
              className="absolute bottom-4 left-0 right-0 text-center eyebrow text-foreground/60 text-[10px]"
              style={{ opacity: visible ? 0.7 : 0, transition: "opacity 1200ms ease-out 1400ms" }}
            >
              Dotakni se za nadaljevanje →
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
