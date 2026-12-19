import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { createPortalLink } from "@/lib/billing/billing.functions";
import { subscriptionActive } from "@/lib/billing/access";
import { useAccess } from "@/lib/billing/use-access";
import { formatDayMonthGenitive } from "@/lib/time";

const STATUS: Record<string, string> = { trialing: "Brezplačni preizkus", active: "Aktivna", past_due: "Plačilo ni uspelo", paused: "Začasno ustavljena", canceled: "Prekinjena" };

/** Razdelek v nastavitvah računa. Dokler je naročnina izklopljena, ga ni. */
export function SubscriptionSettings() {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const portal = useMutation({
    mutationFn: () => createPortalLink(),
    onSuccess: ({ url }) => { window.location.assign(url); },
  });
  if (!access.enabled || !access.ready) return null;
  const s = access.subscription, active = subscriptionActive(s);
  const until = s?.currentPeriodEnd ? formatDayMonthGenitive(s.currentPeriodEnd.slice(0, 10)) : null;
  return (
    <section className="mt-8 border-t border-border pt-6">
      <h2 className="font-serif text-xl font-bold">Naročnina</h2>
      {s ? (
        <>
          <p className="mt-2 text-sm"><b>{STATUS[s.status] ?? s.status}</b> · {s.plan === "year" ? "letna" : "mesečna"}</p>
          {active && until && <p className="mt-1 text-sm text-muted-foreground">{s.cancelAtPeriodEnd ? `Dostop imaš do ${until}, potem se naročnina ne podaljša.` : s.status === "trialing" ? `Preizkus traja do ${until}, nato zaračunamo izbrani paket.` : s.status === "past_due" ? "Posodobi plačilno sredstvo, da ohraniš dostop." : `Podaljša se ${until}.`}</p>}
          <button type="button" onClick={() => portal.mutate()} disabled={portal.isPending} className="mt-4 min-h-11 rounded-[10px] border-[1.5px] border-foreground px-4 text-sm font-bold">{portal.isPending ? "Odpiram …" : "Upravljaj ali prekliči"}</button>
          <Link to="/vracila" hash="odstop" className="ml-4 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-[3px]">Odstop od pogodbe</Link>
          {portal.isError && <p role="alert" className="mt-2 text-sm text-destructive">{portal.error.message}</p>}
        </>
      ) : <p className="mt-2 text-sm text-muted-foreground">Trenutno nimaš naročnine.</p>}
      {!active && <button type="button" onClick={() => setOpen(true)} className="mt-4 min-h-11 rounded-[10px] bg-foreground px-4 text-sm font-bold text-background">Poglej ponudbo</button>}
      {open && <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />}
    </section>
  );
}
