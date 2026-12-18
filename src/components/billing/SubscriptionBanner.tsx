import { useState } from "react";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { useAccess } from "@/lib/billing/use-access";
import { isOfferLive } from "@/lib/promo-config";
import { formatDayMonthGenitive, getPuzzleDate } from "@/lib/time";

/** Pasica na naslovnici: vabilo k naročnini ali obvestilo o brezplačnem tednu. */
export function SubscriptionBanner() {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  if (!access.enabled || !access.ready || access.subscribed) return null;
  const week = access.cfg.offers.freeweek, free = isOfferLive(week, getPuzzleDate());
  return (
    <section className="mt-8 flex flex-col items-start gap-3 rounded-[14px] border border-foreground bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-serif text-[20px] font-black leading-tight">{free ? week.label : "Odkleni vse igre"}</h2>
        <p className="mt-1 text-pretty text-[14px] leading-[1.4] text-muted-foreground">{free ? `Vse igre, arhiv in statistika so odprti za vse${week.to ? ` do ${formatDayMonthGenitive(week.to)}` : ""}.` : "Dnevnih pet je brezplačnih. Naročnina doda ostale igre, arhiv in celotno statistiko."}</p>
      </div>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 shrink-0 rounded-[10px] bg-foreground px-5 text-[15px] font-bold text-background">Poglej ponudbo</button>
      {open && <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />}
    </section>
  );
}
