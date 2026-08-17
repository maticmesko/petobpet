import { createFileRoute, Link } from "@tanstack/react-router";
import { GAMES } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/kako-igrati")({
  head: () =>
    pageHead({
      path: "/kako-igrati",
      title: "Kako igrati — Top5 ob 5",
      description:
        "Kratka navodila za vse igre Top5 ob 5: Povezave, Časovnica, Vijuga, Preklop, Planinka in Odmev — pravila, namigi in točkovanje.",
      ogDescription:
        "Pravila, namigi in točkovanje za vseh šest iger Top5 ob 5 — v nekaj stavkih na igro.",
    }),
  component: Page,
});

function Page() {
  return (
    <PageShell>
      <PageNav />
      <PageHeader title="Kako igrati" />
      <ul className="mt-6 divide-y divide-border border-b border-border">
        {GAMES.map((g) => (
          <li key={g.key}>
            <Link
              to="/igra/$game"
              params={{ game: g.key }}
              className="grid grid-cols-[3px_auto_minmax(0,1fr)_auto] items-center gap-4 py-4 active:opacity-70"
            >
              <span
                aria-hidden
                className="self-center h-12 rounded-sm"
                style={{ backgroundColor: `var(--${g.color})` }}
              />
              <GameIcon game={g.key} size={36} className="text-foreground shrink-0" />
              <div className="min-w-0">
                <div className="font-serif text-xl md:text-2xl font-bold truncate">{g.name}</div>
                <p className="mt-0.5 text-[13px] md:text-sm text-muted-foreground leading-snug">
                  {g.shortHow}
                </p>
              </div>
              <span aria-hidden className="text-2xl text-muted-foreground leading-none">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 eyebrow text-muted-foreground normal-case">
        Namigov je neomejeno. Vsak namig odšteje točke.
      </p>
    </PageShell>
  );
}
