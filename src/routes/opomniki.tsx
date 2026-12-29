import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { ReminderSettings } from "@/components/notify/ReminderSettings";
import { EditorialFooter } from "@/components/EditorialFooter";

export const Route = createFileRoute("/opomniki")({
  head: () => ({
    meta: [
      { title: "Opomniki — Top5ob5" },
      {
        name: "description",
        content:
          "Kratek opomnik okoli ure, ko običajno igraš. Največ dvakrat na dan, nikoli po igri.",
      },
      { property: "og:title", content: "Opomniki — Top5ob5" },
      { property: "og:description", content: "Kratek opomnik okoli ure, ko običajno igraš." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OpomnikiPage,
});

function OpomnikiPage() {
  return (
    <>
      <PageShell width="narrow">
        <PageNav
          right={
            <Link to="/niz" className="hover:text-foreground">
              Moj niz ›
            </Link>
          }
        />
        <PageHeader
          eyebrow="Opomniki"
          title="Ob pravi uri, brez pridiganja."
          subtitle="Kratko obvestilo okoli ure, ko običajno igraš. Največ dvakrat na dan. Ko so današnje uganke rešene, molčimo."
        />
        <ReminderSettings />
      </PageShell>
      <EditorialFooter />
    </>
  );
}
