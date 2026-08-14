import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/kontakt")({
  head: () => ({
    meta: [
      { title: "Kontakt — Top5 ob 5" },
      {
        name: "description",
        content:
          "Piši uredništvu Top5 ob 5: predlogi za nove uganke, prijave napak v igrah, vprašanja o Družbah in ideje za izboljšave dnevne izdaje.",
      },
      { property: "og:title", content: "Kontakt — Top5 ob 5" },
      {
        property: "og:description",
        content:
          "Predlogi, napake in ideje za nove uganke — uredništvo Top5 ob 5 odgovarja na pozdrav@top5ob5.si.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/kontakt" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://petobpet.lovable.app/kontakt" }],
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
            Pišite nam
          </h1>
        </header>
        <div className="mt-6 font-serif text-lg leading-relaxed">
          <p>
            Predlogi, napake, ideje za nove uganke — vabljeni na{" "}
            <a href="mailto:pozdrav@top5ob5.si" className="border-b border-foreground">pozdrav@top5ob5.si</a>.
          </p>
        </div>
      </div>
    </main>
  );
}
