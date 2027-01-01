import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { OfferSheet } from "@/components/billing/OfferSheet";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { useAccess } from "@/lib/billing/use-access";
import { EDITORIAL_KEYS, EXTRA_GAMES, EXTRA_KEYS, type ExtraKey } from "@/lib/extra/games";
import { REFUND_DAYS } from "@/lib/legal";
import { getPromoConfig } from "@/lib/promo.functions";
import { DEFAULT_PROMO, type GameAccess, type PromoConfig } from "@/lib/promo-config";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/cenik")({
  loader: () => getPromoConfig().catch(() => DEFAULT_PROMO),
  head: ({ loaderData }) =>
    pageHead({
      path: "/cenik",
      title: "Naročnina in cenik — Top5ob5",
      description: "Kaj je pri Top5ob5 brezplačno, kaj dobiš z naročnino in koliko stane.",
      // Dokler naročnine ni v prodaji, je stran dosegljiva samo po neposredni povezavi.
      noindex: !loaderData?.billing.enabled,
    }),
  component: Page,
});

const OTHER: Record<string, string> = {
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Vikend skandinavka",
};
function names(cfg: PromoConfig, want: GameAccess): string[] {
  const extra = EXTRA_KEYS.filter((k: ExtraKey) => cfg.games[k] === want).map(
    (k) => EXTRA_GAMES[k].name,
  );
  return [
    ...Object.keys(OTHER)
      .filter((k) => cfg.games[k] === want)
      .map((k) => OTHER[k]),
    ...extra,
  ];
}
const join = (a: string[]) =>
  a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} in ${a[a.length - 1]}`;

function Page() {
  const cfg = Route.useLoaderData();
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const { enabled, lockArchive, lockStats } = cfg.billing;
  const base = cfg.offers.osnovno,
    free = names(cfg, "free"),
    sub = names(cfg, "sub");
  const freeList = [
    "Današnjih pet ugank: Povezave, Časovnica, Vijuga, Odmev in Planinka",
    ...(free.length ? [join(free)] : []),
    "Niz, družbe in deljenje rezultatov",
    ...(lockArchive ? [] : ["Arhiv preteklih ugank"]),
    ...(lockStats ? [] : ["Statistika"]),
  ];
  const subList = [
    "Vse, kar je brezplačno",
    ...(sub.length ? [join(sub)] : []),
    ...(lockArchive ? ["Celoten arhiv preteklih ugank"] : []),
    ...(lockStats ? ["Podrobna statistika"] : []),
    "Brez oglasov",
  ];
  const some = EDITORIAL_KEYS.some((k) => cfg.games[k] === "sub" || cfg.games[k] === "free");
  return (
    <PageShell>
      <PageNav />
      <PageHeader
        eyebrow="Naročnina"
        title="Cenik"
        subtitle="Današnjih pet ugank je in ostane brezplačnih."
      />
      {!enabled && (
        <p
          role="note"
          className="mt-6 rounded-[12px] border border-border bg-card px-4 py-3 text-[15px] leading-[1.45]"
        >
          Naročnina še ni v prodaji. Trenutno je na Top5ob5 vse brezplačno.
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Plan title="Brezplačno" price="0 €" items={freeList} />
        <Plan
          title="Naročnik"
          price={`${base.yearPrice} na leto`}
          note={`ali ${base.monthPrice} na mesec`}
          items={subList}
          strong
        />
      </div>
      {enabled && access.ready && !access.subscribed && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-6 min-h-12 w-full rounded-[10px] bg-foreground px-4 text-[16px] font-bold text-background active:opacity-80"
        >
          Izberi paket
        </button>
      )}
      {enabled && access.subscribed && (
        <p className="mt-6 text-[15px] font-bold">Naročnino že imaš. Hvala!</p>
      )}
      <div className="mt-6 space-y-2.5 text-[15px] leading-[1.5] text-muted-foreground">
        <p>
          Naročnina se po izteku obdobja samodejno podaljša za enako obdobje. Prekličeš jo kadarkoli
          v nastavitvah računa, dostop pa imaš do konca plačanega obdobja.
        </p>
        <p>
          Plačaš varno s kartico prek Stripa. Končni znesek vidiš, preden potrdiš plačilo. Ponudnik
          ni zavezanec za DDV.
        </p>
        <p>V {REFUND_DAYS} dneh po nakupu ti brez razloga vrnemo celoten znesek.</p>
        {some && <p>Nekatere dodatne igre izhajajo samo na določene dni v tednu.</p>}
      </div>
      <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-[15px] font-bold">
        <Link
          to="/pogoji-nakupa"
          className="inline-flex min-h-11 items-center underline underline-offset-[3px]"
        >
          Pogoji nakupa
        </Link>
        <Link
          to="/vracila"
          className="inline-flex min-h-11 items-center underline underline-offset-[3px]"
        >
          Vračila in odstop
        </Link>
        <Link
          to="/zasebnost"
          className="inline-flex min-h-11 items-center underline underline-offset-[3px]"
        >
          Zasebnost
        </Link>
      </p>
      {open && (
        <OfferSheet access={access} context={{ ctx: "banner" }} onClose={() => setOpen(false)} />
      )}
    </PageShell>
  );
}

function Plan({
  title,
  price,
  note,
  items,
  strong,
}: {
  title: string;
  price: string;
  note?: string;
  items: string[];
  strong?: boolean;
}) {
  return (
    <section
      className="rounded-[14px] bg-card p-4"
      style={{ border: strong ? "2px solid var(--foreground)" : "1px solid var(--border)" }}
    >
      <h2 className="eyebrow">{title}</h2>
      <p className="mt-2 font-serif text-[26px] font-black leading-none tabular-nums">{price}</p>
      {note ? (
        <p className="mt-1.5 min-h-5 text-[14px] text-muted-foreground">{note}</p>
      ) : (
        <p aria-hidden className="mt-1.5 hidden min-h-5 sm:block" />
      )}
      <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
        {items.map((t) => (
          <li
            key={t}
            className="grid grid-cols-[18px_minmax(0,1fr)] gap-2 text-[14px] leading-[1.4]"
          >
            <span aria-hidden className="font-black">
              ✓
            </span>
            <span className="text-pretty">{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
