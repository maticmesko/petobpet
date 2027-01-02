import { useEffect, useState } from "react";
import { momentsBusy, onMoments } from "@/lib/moments";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { isNewYear } from "@/lib/billing/offers";
import { useAccess } from "@/lib/billing/use-access";
import { isOfferLive } from "@/lib/promo-config";
import { formatDayMonthGenitive, getPuzzleDate } from "@/lib/time";

const SHOWN = "t5:ponudba-dan";

/**
 * Pasica na naslovnici. Ko igralec reši vsaj eno dnevno uganko, se ponudba
 * enkrat na dan odpre sama.
 */
export function SubscriptionBanner({ solvedToday = 0 }: { solvedToday?: number }) {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const today = getPuzzleDate();
  const show = access.enabled && access.ready && !access.subscribed;
  const week = access.cfg.offers.freeweek,
    free = isOfferLive(week, today);
  const sezona = access.cfg.offers.sezona;
  const newYear = isOfferLive(sezona, today) && isNewYear(sezona);

  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const check = () => setCalm(!momentsBusy());
    check();
    return onMoments(check);
  }, []);

  useEffect(() => {
    // Ponudba počaka, da se odvrtijo 5/5 in nagrade.
    if (!show || free || solvedToday < 1 || !calm) return;
    try {
      if (localStorage.getItem(SHOWN) === today) return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      if (momentsBusy()) return;
      try {
        localStorage.setItem(SHOWN, today);
      } catch {
        /* ignore */
      }
      setOpen(true);
    }, 900);
    return () => clearTimeout(t);
  }, [show, free, solvedToday, today, calm]);

  if (!show) return null;

  if (newYear) {
    return (
      <>
        {open && (
          <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />
        )}
        <section
          className="relative mt-8 overflow-hidden rounded-[16px] p-5 text-white"
          style={{ background: "linear-gradient(160deg,#0f1b3d 0%,#1b2a5c 60%,#2a1d4f 100%)" }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-3 -right-1 font-serif text-[80px] font-black leading-none tracking-[-0.05em] opacity-20"
            style={{ color: "#f5c542" }}
          >
            2027
          </span>
          <p
            className="relative text-[11px] font-bold uppercase tracking-[0.14em]"
            style={{ color: "#f5c542" }}
          >
            Novoletna zaobljuba{sezona.to ? ` · do ${formatDayMonthGenitive(sezona.to)}` : ""}
          </p>
          <h2 className="relative mt-1.5 font-serif text-[24px] font-black leading-[1.1]">
            Letos treniraj tudi možgane.
          </h2>
          <p className="relative mt-1.5 max-w-[420px] text-pretty text-[14px] leading-[1.45] opacity-90">
            Vse uganke, tudi zaklenjene, arhiv in brez oglasov. Letna naročnina prvo leto za pol
            cene: <b>{sezona.yearPrice}</b> namesto {access.cfg.offers.osnovno.yearPrice}.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative mt-4 min-h-11 rounded-[10px] px-5 text-[15px] font-bold"
            style={{ background: "#f5c542", color: "#0f1b3d" }}
          >
            Sprejmi zaobljubo
          </button>
        </section>
      </>
    );
  }

  return (
    <section className="mt-8 flex flex-col items-start gap-3 rounded-[14px] border border-foreground bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-serif text-[20px] font-black leading-tight">
          {free ? week.label : "Odkleni vse igre."}
        </h2>
        <p className="mt-1 text-pretty text-[14px] leading-[1.4] text-muted-foreground">
          {free
            ? `Vse igre, arhiv in statistika so odprti za vse${week.to ? ` do ${formatDayMonthGenitive(week.to)}` : ""}.`
            : "Dnevnih pet je brezplačnih. Naročnina doda ostale igre, arhiv in celotno statistiko."}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 shrink-0 rounded-[10px] bg-foreground px-5 text-[15px] font-bold text-background"
      >
        Poglej ponudbo
      </button>
      {open && (
        <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}
