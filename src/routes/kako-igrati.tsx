import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/kako-igrati")({
  head: () => ({
    meta: [
      { title: "Kako igrati — Top5 ob 5" },
      { name: "description", content: "Kratka navodila za vseh šest iger na Top5 ob 5." },
      { property: "og:title", content: "Kako igrati — Top5 ob 5" },
      { property: "og:description", content: "Kratka navodila za vseh šest iger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const GAMES = [
  { name: "Povezave", how: "Razvrsti 16 pojmov v štiri skupine po štiri." },
  { name: "Časovnica", how: "Postavi pet dogodkov v pravi vrstni red — od najstarejšega do najnovejšega." },
  { name: "Vijuga", how: "Vleci prek sosednjih črk in poišči vse besede v mreži." },
  { name: "Odmev", how: "Prepoznaj skladbo po vse daljšem odlomku." },
  { name: "Planinka", how: "Nariši eno neprekinjeno pot skozi vse celice od koče 1 do vrha." },
  { name: "Preklop", how: "S premišljenimi dotiki izklopi vse celice." },
];

function Page() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md md:max-w-2xl px-5 md:px-8 pt-4 pb-16">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6">
          <div className="eyebrow text-muted-foreground">Navodila</div>
          <h1 className="mt-1 font-serif text-4xl md:text-5xl font-black tracking-tight leading-[0.95]">
            Kako igrati
          </h1>
        </header>
        <ul className="mt-6 divide-y divide-border">
          {GAMES.map((g) => (
            <li key={g.name} className="py-4">
              <div className="font-serif text-xl md:text-2xl font-bold">{g.name}</div>
              <p className="mt-1 text-muted-foreground leading-snug">{g.how}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 eyebrow text-muted-foreground">
          Namigi so neomejeni. Vsak namig doda 30 sekund časovne kazni. Med namigi je 10-sekundni premor.
        </p>
      </div>
    </main>
  );
}
