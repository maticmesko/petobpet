import type { ReactNode } from "react";

export function CrosswordOverlay({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/55 px-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md border border-foreground bg-background p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function CrosswordHelp({ onClose }: { onClose: () => void }) {
  const steps = [
    "Namig je izpisan na dnu zaslona. Številka pove, kje se beseda začne.",
    "Odgovor vtipkajte s tipkovnico. Za popravek uporabite ⌫ Zbriši.",
    "Ko je beseda polna, gremo samodejno na naslednje geslo.",
    "Napake se pokažejo šele na koncu, ko je križanka polna.",
  ];
  return (
    <CrosswordOverlay onClose={onClose}>
      <div className="font-sans text-[13px] text-muted-foreground">Kako igrati</div>
      <ol className="mt-4 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="shrink-0 font-serif text-xl leading-none tabular-nums text-muted-foreground">
              {i + 1}
            </span>
            <span className="font-serif text-base leading-snug">{s}</span>
          </li>
        ))}
      </ol>
      <button
        onClick={onClose}
        className="mt-6 w-full rounded-[3px] border border-foreground bg-foreground py-3 font-sans text-sm text-background"
      >
        Začnimo
      </button>
    </CrosswordOverlay>
  );
}
