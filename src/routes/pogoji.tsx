import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell, Prose } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pogoji")({
  head: () =>
    pageHead({
      path: "/pogoji",
      title: "Pogoji uporabe — Top5 ob 5",
      description:
        "Pogoji uporabe brezplačne dnevne storitve Top5 ob 5: avtorske pravice do ugank in besedil, dovoljeno deljenje rezultatov ter razpoložljivost izdaje ob 5.00.",
      ogDescription:
        "Kako smeš uporabljati Top5 ob 5: avtorske pravice, deljenje rezultatov in razpoložljivost dnevne izdaje ob 5.00.",
    }),
  component: Page,
});

function Page() {
  return (
    <PageShell>
      <PageNav />
      <PageHeader eyebrow="Pravno" title="Pogoji uporabe" />
      <Prose>
        <p>
          Top5 ob 5 je brezplačna dnevna storitev. Uganke, besedila in oblikovanje so avtorsko
          zaščiteni. Igraj za lastno zabavo; deljenje rezultatov je dovoljeno in zaželeno.
        </p>
        <p>
          Ne jamčimo neprekinjenega delovanja, a se trudimo, da izdaja izide vsak dan ob 5.00 po
          ljubljanskem času.
        </p>
      </Prose>
    </PageShell>
  );
}
