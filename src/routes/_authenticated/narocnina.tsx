import { createFileRoute, Link } from "@tanstack/react-router";
import { EditorialFooter } from "@/components/EditorialFooter";
import { HomeNavigation } from "@/components/HomeNavigation";
import { SubscriptionSettings } from "@/components/billing/SubscriptionSettings";
import { useAccess } from "@/lib/billing/use-access";

export const Route = createFileRoute("/_authenticated/narocnina")({
  head: () => ({
    meta: [{ title: "Moja naročnina · Top5ob5" }, { name: "robots", content: "noindex" }],
  }),
  component: NarocninaPage,
});

/** Ena stran za vse: sklenitev, posebne ponudbe, menjava kartice, preklic, odstop. */
function NarocninaPage() {
  const access = useAccess();
  return (
    <main className="min-h-screen bg-background pb-24 xl:pb-0">
      <HomeNavigation />
      <div className="mx-auto w-full max-w-[560px] px-6 pt-8 md:pt-12">
        <h1 className="font-serif text-[32px] font-black leading-none">Moja naročnina</h1>
        {access.ready && !access.enabled ? (
          <p className="mt-4 text-[15px] text-muted-foreground">
            Vse igre so trenutno brezplačne. Naročnine še ni v prodaji.
          </p>
        ) : (
          <SubscriptionSettings />
        )}
        <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold">
          <Link
            to="/cenik"
            className="inline-flex min-h-11 items-center underline underline-offset-[3px]"
          >
            Cenik
          </Link>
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
        </p>
      </div>
      <EditorialFooter />
    </main>
  );
}
