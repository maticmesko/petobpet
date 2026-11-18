import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell, Prose } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/zasebnost")({
  head: () =>
    pageHead({
      path: "/zasebnost",
      title: "Zasebnost — Top5ob5",
      description:
        "Kako Top5ob5 ravna s podatki igralcev: anonimni identifikator brskalnika, shranjevanje rezultatov in kaj vidijo člani zasebnih Družb.",
      ogDescription:
        "Anonimni identifikator brskalnika, shranjeni rezultati in deljenje podatkov v zasebnih Družbah — na kratko in razumljivo.",
    }),
  component: Page,
});

function Page() {
  return (
    <PageShell>
      <PageNav />
      <PageHeader eyebrow="Pravno" title="Zasebnost" />
      <Prose>
        <p>
          Za solo igranje shranjujemo samo anonimno oznako igralca v tvojem brskalniku, da lahko
          prikažemo tvoje rezultate in nize. Nič od tega ni povezano z osebnimi podatki.
        </p>
        <p>
          Če se prijaviš z e-pošto ali Googlom (za Družbe), obdržimo tvoj e-naslov in ime, ki ga
          prikažemo članom tvojih družb. Ne prodajamo in ne delimo podatkov.
        </p>
        <p>
          <strong>Piškotki.</strong> Brez tvojega soglasja uporabljamo le tehnično nujne piškotke
          za prijavo ter shrambo v brskalniku (localStorage) za tvoj napredek, nastavitve in
          anonimno merjenje uporabe naše strani. Merilni in oglaševalski piksel (Meta) se naloži
          šele, ko na pasici za piškotke izbereš »Sprejmi«. Če izbereš »Zavrni«, se ne naloži.
          Izbiro lahko kadar koli spremeniš tako, da počistiš podatke strani v brskalniku.
        </p>

      </Prose>
    </PageShell>
  );
}
