import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell, Prose } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";
import { FeedbackForm } from "@/components/FeedbackForm";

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
          Predlogi, napake, ideje za nove uganke — napiši nam kar tukaj. Sporočilo pride
          neposredno v uredništvo. E-naslov pripiši le, če želiš odgovor.
        </p>
      </Prose>
      <div className="mt-6">
        <FeedbackForm kind="general" />
      </div>
      <p className="mt-8 border-t border-border pt-4 eyebrow text-muted-foreground normal-case">
        Pomembno (pravne zadeve, mediji): <span className="text-foreground">info@5ob5.si</span>
      </p>
    </PageShell>
  );
}

