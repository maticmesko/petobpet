/**
 * Oglasni prostor (spec 5.10).
 * Okvir: 1 px --border zgoraj/spodaj, padding 10px 0 14px, eyebrow »Oglas«.
 * Prostor: radius 6px, črtica --border; črtast vzorec kot nadomestek.
 * Velikosti: pasica 320×100 (telefon) / 728×90 (tablica+), pravokotnik 300×250.
 */
export function AdSlot({ variant, className = "" }: { variant: "banner" | "rectangle"; className?: string }) {
  const size =
    variant === "banner"
      ? "h-[100px] w-full max-w-[320px] md:h-[90px] md:max-w-[728px]"
      : "h-[250px] w-full max-w-[300px]";
  return (
    <div className={`border-y border-border pt-2.5 pb-3.5 ${className}`} data-ad-slot={variant}>
      <p className="eyebrow text-center text-muted-foreground">Oglas</p>
      <div
        aria-hidden
        className={`mx-auto mt-2 rounded-[6px] border border-dashed border-border ${size}`}
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, color-mix(in oklab, var(--border) 30%, transparent) 0 8px, transparent 8px 16px)",
        }}
      />
    </div>
  );
}
