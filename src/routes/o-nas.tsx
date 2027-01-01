import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell, Prose } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/o-nas")({
  head: () =>
    pageHead({
      path: "/o-nas",
      title: "O Top5ob5 — dnevne miselne uganke",
      description: "Kdo smo in zakaj Top5ob5. Uredniška zgodba za dnevne slovenske uganke.",
      ogTitle: "O Top5ob5",
      ogDescription:
        "Uredniška zgodba za Top5ob5 — pet dnevnih slovenskih ugank, enakih za vse igralce, vsak dan ob 5.00.",
    }),
  component: Page,
});

function Page() {
  return (
    <PageShell>
      <PageNav />
      <PageHeader
        eyebrow="Uredništvo"
        title={
          <>
            O Top5<span className="font-normal italic">ob</span>5
          </>
        }
      />
      <Prose>
        <p>
          Top5ob5 je dnevna izdaja petih miselnih ugank v slovenščini. Nova različica izide vsak dan
          ob peti uri zjutraj — enaka za vse igralce.
        </p>
        <p>
          Vsak dan pripravi izdajo urednik, ki v uganke položi kanček dneva — datum, dogodek,
          razpoloženje. Igraš sam ali v družbi.
        </p>
      </Prose>
    </PageShell>
  );
}
