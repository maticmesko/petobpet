import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { createPortalLink } from "@/lib/billing/billing.functions";
import { subscriptionActive } from "@/lib/billing/access";
import { useAccess } from "@/lib/billing/use-access";

const STATUS: Record<string, { label: string; tone: string }> = {
  trialing: { label: "Brezplačni preizkus", tone: "var(--success, #2f8f5b)" },
  active: { label: "Aktivna", tone: "var(--success, #2f8f5b)" },
  past_due: { label: "Plačilo ni uspelo", tone: "var(--destructive)" },
  paused: { label: "Začasno ustavljena", tone: "var(--muted-foreground)" },
  canceled: { label: "Prekinjena", tone: "var(--muted-foreground)" },
};
const PERKS = [
  "Vse dodatne igre in križanke",
  "Celoten arhiv preteklih ugank",
  "Podrobna statistika",
  "Brez oglasov",
];
const longDate = (iso: string) =>
  new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Ljubljana",
  }).format(new Date(iso));
const daysLeft = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 864e5));

/** Pregled naročnine: kaj ima igralec, do kdaj, in hitri gumbi za upravljanje. */
export function SubscriptionSettings({ heading = false }: { heading?: boolean }) {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const portal = useMutation({
    mutationFn: () => createPortalLink(),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  if (!access.enabled || !access.ready) return null;
  const s = access.subscription,
    active = subscriptionActive(s);
  const st = s ? (STATUS[s.status] ?? { label: s.status, tone: "var(--muted-foreground)" }) : null;
  const end = s?.currentPeriodEnd ?? null;
  const price = s
    ? s.plan === "year"
      ? access.cfg.offers.osnovno.yearPrice + " na leto"
      : access.cfg.offers.osnovno.monthPrice + " na mesec"
    : "";
  const nextLine =
    !s || !active || !end
      ? null
      : s.cancelAtPeriodEnd
        ? { k: "Dostop do", v: longDate(end), hint: "Naročnina se ne bo podaljšala." }
        : s.status === "trialing"
          ? {
              k: "Preizkus do",
              v: longDate(end),
              hint: `Nato ${price}. Prekličeš lahko do tedaj brez stroškov.`,
            }
          : s.status === "past_due"
            ? {
                k: "Ukrepaj",
                v: "Posodobi kartico",
                hint: "Plačilo ni uspelo. Dostop ohraniš, ko posodobiš plačilno sredstvo.",
              }
            : { k: "Naslednje plačilo", v: longDate(end), hint: price };

  return (
    <section className="mt-8">
      {heading && <h2 className="mb-3 font-serif text-xl font-bold">Naročnina</h2>}
      {s && st ? (
        <div className="overflow-hidden rounded-[16px] border-[1.5px] border-foreground bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Tvoj paket
              </p>
              <p className="mt-0.5 font-serif text-[26px] font-black leading-none">
                {s.plan === "year" ? "Letna" : "Mesečna"} naročnina
              </p>
            </div>
            <span
              className="shrink-0 rounded-full px-3 py-1 text-[12px] font-bold text-white"
              style={{ background: st.tone }}
            >
              {st.label}
            </span>
          </div>
          {nextLine && (
            <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-4">
              <div>
                <p className="text-[13px] text-muted-foreground">{nextLine.k}</p>
                <p className="font-serif text-[20px] font-black leading-tight">{nextLine.v}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{nextLine.hint}</p>
              </div>
              {end && s.status !== "past_due" && (
                <div className="grid size-[68px] place-items-center rounded-full border-2 border-foreground text-center">
                  <span className="font-serif text-[22px] font-black leading-none tabular-nums">
                    {daysLeft(end)}
                  </span>
                  <span className="-mt-2 text-[10px] font-bold uppercase tracking-[0.08em]">
                    dni
                  </span>
                </div>
              )}
            </div>
          )}
          {active && (
            <ul className="grid gap-1.5 border-t border-border px-5 py-4 text-[14px] sm:grid-cols-2">
              {PERKS.map((p) => (
                <li key={p} className="flex gap-2">
                  <span aria-hidden className="font-black">
                    ✓
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2 border-t border-border bg-background/60 px-5 py-4 sm:flex-row">
            <button
              type="button"
              onClick={() => portal.mutate()}
              disabled={portal.isPending}
              className="min-h-11 flex-1 rounded-[10px] bg-foreground px-4 text-sm font-bold text-background disabled:opacity-60"
            >
              {portal.isPending
                ? "Odpiram …"
                : s.status === "past_due"
                  ? "Posodobi kartico"
                  : "Upravljaj naročnino"}
            </button>
            {active && !s.cancelAtPeriodEnd && (
              <button
                type="button"
                onClick={() => portal.mutate()}
                disabled={portal.isPending}
                className="min-h-11 flex-1 rounded-[10px] border-[1.5px] border-foreground px-4 text-sm font-bold"
              >
                Prekliči naročnino
              </button>
            )}
          </div>
          <p className="px-5 pb-4 text-[12px] text-muted-foreground">
            Kartico, račune, menjavo paketa in preklic urejaš na varni Stripovi strani.{" "}
            <Link
              to="/vracila"
              hash="odstop"
              className="font-bold underline underline-offset-[3px]"
            >
              Odstop v 14 dneh
            </Link>
          </p>
          {portal.isError && (
            <p role="alert" className="px-5 pb-4 text-sm text-destructive">
              {portal.error.message}
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-[16px] border-[1.5px] border-foreground bg-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Tvoj paket
          </p>
          <p className="mt-0.5 font-serif text-[26px] font-black leading-none">Brezplačno</p>
          <p className="mt-2 text-[14px] text-muted-foreground">
            Imaš pet dnevnih ugank. Naročnina odklene še:
          </p>
          <ul className="mt-2 grid gap-1.5 text-[14px]">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-2">
                <span aria-hidden className="font-black">
                  +
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!active && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 min-h-12 w-full rounded-[10px] bg-foreground px-4 text-[15px] font-bold text-background"
        >
          {s ? "Obnovi naročnino" : "Poglej ponudbo"}
        </button>
      )}
      {open && (
        <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}
