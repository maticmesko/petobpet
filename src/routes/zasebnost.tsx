import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/zasebnost")({
  head: () => ({
    meta: [
      { title: "Zasebnost — Top5 ob 5" },
      { name: "description", content: "Kako ravnamo s podatki igralcev na Top5 ob 5." },
      { property: "og:title", content: "Zasebnost — Top5 ob 5" },
      { property: "og:description", content: "Kako ravnamo s podatki." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md md:max-w-2xl px-5 md:px-8 pt-4 pb-16">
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
