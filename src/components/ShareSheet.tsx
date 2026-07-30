import { useEffect } from "react";

interface Props {
  text: string;
  url?: string;
  onClose: () => void;
}

/** Preprost izbirnik omrežij za deljenje (fallback, ko Web Share ni na voljo). */
export function ShareSheet({ text, url = "https://petobpet.lovable.app", onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const t = encodeURIComponent(text);
  const u = encodeURIComponent(url);

  const targets: { label: string; href: string }[] = [
    { label: "WhatsApp", href: `https://wa.me/?text=${t}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { label: "X (Twitter)", href: `https://twitter.com/intent/tweet?text=${t}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}&quote=${t}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "E-pošta", href: `mailto:?subject=${encodeURIComponent("Top5ob5 — 5/5")}&body=${t}` },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Deli rezultat"
      onClick={onClose}
      style={{ background: "color-mix(in oklab, var(--foreground) 35%, transparent)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-background border-2 border-foreground p-5 pb-safe"
      >
        <div className="flex items-center justify-between">
          <div className="eyebrow">Deli svoj 5/5</div>
          <button onClick={onClose} aria-label="Zapri" className="text-xl leading-none px-2">
            ×
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {targets.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noreferrer noopener"
              className="border border-foreground h-11 flex items-center justify-center eyebrow normal-case"
            >
              {s.label}
            </a>
          ))}
        </div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(`${text}`).catch(() => {});
            onClose();
          }}
          className="mt-3 w-full h-11 bg-foreground text-background eyebrow"
        >
          Kopiraj besedilo
        </button>
      </div>
    </div>
  );
}
