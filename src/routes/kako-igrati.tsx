import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import { HowToStory } from "@/components/story/HowToStory";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/kako-igrati")({
  head: () =>
    pageHead({
      path: "/kako-igrati",
      title: "Kako igrati — Top5ob5",
      description:
        "Vodena predstavitev Top5ob5: pet dnevnih ugank — Povezave, Časovnica, Vijuga, Odmev in Planinka — v petih učnih potezah.",
      ogDescription:
        "Vodena predstavitev vseh petih dnevnih iger Top5ob5 — z enim klikom rešiš vsako učno uganko.",
    }),
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-background">
      <h1 className="sr-only">Kako igrati Top5ob5</h1>
      <ClientOnly>
        <HowToStory
          onClose={() => navigate({ to: "/" })}
          onFinish={() => navigate({ to: "/igra/$game", params: { game: "povezave" } })}
        />
      </ClientOnly>
    </main>
  );
}
