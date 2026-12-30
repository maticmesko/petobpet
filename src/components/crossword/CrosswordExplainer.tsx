import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { CrosswordMeta } from "@/lib/crossword/config";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";

const RULES: Record<string, string[]> = {
  mini: [
    "Tapni polje, spodaj se izpiše namig.",
    "Ko je beseda polna, gremo samodejno na naslednjo.",
  ],
  midi: ["Tapni polje, spodaj se izpiše namig.", "S puščicama ‹ › preskočiš na drugo geslo."],
  skandi: [
    "V mreži so samo puščice — celoten namig je spodaj.",
    "Ob izbiri gesla se mreža približa, po rešitvi spet oddalji.",
  ],
};

/**
 * Enak tutorialni okvir kot pri glavnih petih igrah:
 * diagonalno ozadje, črtkani robovi in trak »ni prava igra«.
 */
export function CrosswordExplainer({
  meta,
  onClose,
}: {
  meta: CrosswordMeta;
  onClose: () => void;
}) {
  const color = `var(--${meta.color})`;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevActive?.focus?.();
    };
  }, [onClose]);

  const rules = RULES[meta.variant] ?? [];

  const node = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Kako se igra ${meta.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-muted/40"
      style={{
        backgroundImage:
          "repeating-linear-gradient(45deg, color-mix(in oklch, var(--foreground) 4%, transparent) 0 8px, transparent 8px 16px)",
      }}
    >
      <div className="border-b-2 border-dashed border-foreground bg-background px-5 md:px-8 py-2 eyebrow flex items-baseline justify-between gap-3">
        <span style={{ color }}>Tutorial · ni prava igra</span>
        <button
          onClick={onClose}
          aria-label="Zapri navodila"
          className="text-muted-foreground hover:text-foreground"
        >
          Zapri ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-2xl px-5 md:px-8 pt-5 pb-6">
          <div className="border-2 border-dashed border-foreground bg-background p-5 md:p-6">
            <header className="border-b border-foreground pb-4">
              <div className="flex items-center gap-3">
                <CrosswordIcon
                  variant={meta.variant}
                  size={36}
                  className="text-foreground shrink-0"
                />
                <h2 className="font-serif text-3xl md:text-4xl font-black tracking-tight leading-[0.95]">
                  Kako igrati: {meta.name}
                </h2>
              </div>
              <p className="mt-3 text-sm leading-snug text-muted-foreground">{meta.tagline}</p>
            </header>

            <ol className="mt-6 divide-y divide-border border-t border-b border-border">
              {rules.map((rule, i) => (
                <li key={i} className="flex items-baseline gap-4 py-3">
                  <span className="eyebrow tabular-nums text-muted-foreground w-5 shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-sm leading-snug">{rule}</span>
                </li>
              ))}
              <li className="flex items-baseline gap-4 py-3">
                <span className="eyebrow tabular-nums text-muted-foreground w-5 shrink-0">
                  {rules.length + 1}
                </span>
                <span className="text-sm leading-snug">
                  Napake se pokažejo šele, ko je križanka polna. Namig odkrije eno črko.
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>

      <div
        className="border-t-2 border-dashed border-foreground bg-background px-5 md:px-8 pt-4"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto w-full max-w-md sm:max-w-2xl md:max-w-2xl">
          <button
            onClick={onClose}
            className="w-full border-2 border-foreground bg-foreground text-background py-3 eyebrow"
          >
            Nazaj k igri
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(node, document.body);
}
