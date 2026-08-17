import type { ReactNode } from "react";

/** Enoten modalni okvir (rezultati, razlage, opozorila) za celotno aplikacijo. */
export function OverlayCard({
  children,
  onClose,
  className = "",
}: {
  children: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md sm:max-w-lg rounded-[var(--r-card)] border-2 border-foreground bg-background p-6 animate-scale-in ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
