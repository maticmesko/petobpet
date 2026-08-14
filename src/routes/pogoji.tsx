import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/pogoji")({
  head: () => ({
    meta: [
      { title: "Pogoji uporabe — Top5 ob 5" },
      {
        name: "description",
        content:
          "Pogoji uporabe brezplačne dnevne storitve Top5 ob 5: avtorske pravice do ugank in besedil, dovoljeno deljenje rezultatov ter razpoložljivost izdaje ob 5.00.",
      },
      { property: "og:title", content: "Pogoji uporabe — Top5 ob 5" },
      {
        property: "og:description",
        content:
          "Kako smeš uporabljati Top5 ob 5: avtorske pravice, deljenje rezultatov in razpoložljivost dnevne izdaje ob 5.00.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/pogoji" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://petobpet.lovable.app/pogoji" }],
  }),
  component: Page,
});



function Page() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-2xl px-5 md:px-8 pt-4 pb-16">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6">
          <div className="eyebrow text-muted-foreground">Pravno</div>
          <h1 className="mt-1 font-serif text-4xl md:text-5xl font-black tracking-tight leading-[0.95]">
            Pogoji uporabe
          </h1>
        </header>
        <div className="mt-6 font-serif text-lg leading-relaxed space-y-4">
          <p>
            Top5 ob 5 je brezplačna dnevna storitev. Uganke, besedila in oblikovanje so avtorsko
            zaščiteni. Igraj za lastno zabavo; deljenje rezultatov je dovoljeno in zaželeno.
          </p>
          <p>
            Ne jamčimo neprekinjenega delovanja, a se trudimo, da izdaja izide vsak dan ob 5.00 po
            ljubljanskem času.
          </p>
        </div>
      </div>
    </main>
  );
}
