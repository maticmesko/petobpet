import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell, Prose } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/kontakt")({
  head: () =>
    pageHead({
      path: "/kontakt",
      title: "Kontakt — Top5 ob 5",
      description:
        "Predlogi, napake in ideje za nove uganke. Piši uredništvu Top5 ob 5 na pozdrav@top5ob5.si.",
      ogTitle: "Pišite nam — Top5 ob 5",
    }),
  component: Page,
});

function Page() {
  return (
    <PageShell>
      <PageNav />
      <PageHeader eyebrow="Uredništvo" title="Pišite nam" />
      <Prose>
        <p>
          Predlogi, napake, ideje za nove uganke — vabljeni na{" "}
          <a href="mailto:pozdrav@top5ob5.si" className="border-b border-foreground">
            pozdrav@top5ob5.si
          </a>
          .
        </p>
      </Prose>
    </PageShell>
  );
}
