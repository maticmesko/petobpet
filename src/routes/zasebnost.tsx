import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/zasebnost")({
  head: () => ({
    meta: [
      { title: "Zasebnost — Top5 ob 5" },
      {
        name: "description",
        content:
          "Kako Top5 ob 5 ravna s podatki igralcev: anonimni identifikator brskalnika, shranjevanje rezultatov in kaj vidijo člani zasebnih Družb.",
      },
      { property: "og:title", content: "Zasebnost — Top5 ob 5" },
      {
        property: "og:description",
        content:
          "Anonimni identifikator brskalnika, shranjeni rezultati in deljenje podatkov v zasebnih Družbah — na kratko in razumljivo.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/zasebnost" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://petobpet.lovable.app/zasebnost" }],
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
            Zasebnost
          </h1>
        </header>
        <div className="mt-6 font-serif text-lg leading-relaxed space-y-4">
          <p>
            Za solo igranje shranjujemo samo anonimno oznako igralca v tvojem brskalniku, da lahko
            prikažemo tvoje rezultate in nize. Nič od tega ni povezano z osebnimi podatki.
          </p>
          <p>
            Če se prijaviš z e-pošto ali Googlom (za Družbe), obdržimo tvoj e-naslov in ime, ki ga
            prikažemo članom tvojih družb. Ne prodajamo in ne delimo podatkov.
          </p>
        </div>
      </div>
    </main>
  );
}
