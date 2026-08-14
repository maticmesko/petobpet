import { createFileRoute, Link } from "@tanstack/react-router";
import { GAMES } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";

export const Route = createFileRoute("/kako-igrati")({
  head: () => ({
    meta: [
      { title: "Kako igrati — Top5 ob 5" },
      {
        name: "description",
        content:
          "Kratka navodila za vse igre Top5 ob 5: Povezave, Časovnica, Vijuga, Preklop, Planinka in Odmev — pravila, namigi in točkovanje.",
      },
      { property: "og:title", content: "Kako igrati — Top5 ob 5" },
      {
        property: "og:description",
        content:
          "Pravila, namigi in točkovanje za vseh šest iger Top5 ob 5 — v nekaj stavkih na igro.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/kako-igrati" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://petobpet.lovable.app/kako-igrati" }],
  }),
  component: Page,
});

function Page() {
  const games = GAMES;
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-2xl md:max-w-2xl px-5 md:px-8 pt-4 pb-16">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">
          ← Domov
        </Link>
        <header className="mt-6 border-t border-b border-foreground py-5">
          <h1 className="font-serif text-4xl md:text-5xl font-black tracking-tight leading-[0.95]">
            Kako igrati
          </h1>
        </header>
        <ul className="divide-y divide-border border-b border-border">
          {games.map((g) => (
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
      </div>
    </main>
  );
}
