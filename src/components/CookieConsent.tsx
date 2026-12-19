import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { denyConsent, grantConsent, readConsent } from "@/lib/pixel";

/** Minimalen pas s privolitvijo za merjenje; prikaže se le enkrat. */
export function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (readConsent() === null) setShow(true);
  }, []);

  if (!show) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[70] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      data-nonmodal=""
      aria-label="Privolitev za piškotke"
    >
      <div
        className="mx-auto flex max-w-xl flex-col gap-3 border border-border bg-card p-4 shadow-lg sm:flex-row sm:items-center"
        style={{ borderRadius: "var(--r-card)" }}
      >
        <p className="flex-1 text-[13px] leading-snug text-muted-foreground">
          Za merjenje obiska in oglaševanje uporabljamo piškotke.{" "}
          <Link to="/zasebnost" className="underline">
            Več o zasebnosti
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => {
              denyConsent();
              setShow(false);
            }}
            className="h-10 flex-1 rounded-[var(--r-btn)] border border-border px-4 text-[13px] font-bold hover:bg-accent sm:flex-none"
          >
            Zavrni
          </button>
          <button
            onClick={() => {
              grantConsent();
              setShow(false);
            }}
            className="h-10 flex-1 rounded-[var(--r-btn)] bg-primary px-4 text-[13px] font-bold text-primary-foreground hover:opacity-90 sm:flex-none"
          >
            Sprejmi
          </button>
        </div>
      </div>
    </div>
  );
}
