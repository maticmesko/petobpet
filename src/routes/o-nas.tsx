import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/o-nas")({
  head: () => ({
    meta: [
      { title: "O Top5 ob 5 — dnevne miselne uganke" },
      { name: "description", content: "Kdo smo in zakaj Top5 ob 5. Uredniška zgodba za dnevne slovenske uganke." },
      { property: "og:title", content: "O Top5 ob 5" },
      {
        property: "og:description",
        content:
          "Uredniška zgodba za Top5 ob 5 — pet dnevnih slovenskih ugank, enakih za vse igralce, vsak dan ob 5.00.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/o-nas" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://petobpet.lovable.app/o-nas" }],
  }),
  component: Page,
});

function Page() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-2xl px-5 md:px-8 pt-4 pb-16">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6">
          <div className="eyebrow text-muted-foreground">Uredništvo</div>
          <h1 className="mt-1 font-serif text-4xl md:text-5xl font-black tracking-tight leading-[0.95]">
            O Top5 ob 5
          </h1>
        </header>
        <div className="mt-6 font-serif text-lg leading-relaxed space-y-4">
          <p>
            Top5 ob 5 je dnevna izdaja petih miselnih ugank v slovenščini. Nova različica izide vsak
            dan ob peti uri zjutraj — enaka za vse igralce.
          </p>
          <p>
            Vsak dan pripravi izdajo urednik, ki v uganke položi kanček dneva — datum, dogodek,
            razpoloženje. Igraš sam ali v družbi, brez oglasov in brez naročnine.
          </p>
        </div>
      </div>
    </main>
  );
}
