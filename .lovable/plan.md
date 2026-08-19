# Planinka: lastna ikona vrha, geometrijske stene, lažje kontrole

## 1. Lastna gorska ikona namesto emojija

Nova komponenta `src/components/icons/PeakIcon.tsx` — enostavna stroke ikona gore
(stroke 1.5–2 px, `currentColor`, brez fill), narisana v istem jeziku kot logo Planinke:
dva vrhova, `strokeLinejoin: miter/round` po vzoru ostalih ikon. Dve različici prek
propa: `variant="rock"` (zaprto polje na mreži) in `variant="summit"` (vrh/finish).

Uporabi jo na dveh mestih:
- Zaprta polja (skale) na mreži: `⛰` znak zamenja `<PeakIcon variant="rock" />`,
  velikost sorazmerna s celico, barva `var(--foreground)` z nizko opacity.
- Zanimivost "Osvojil/a si {vrh}" v zaključnem zaslonu: `🏔️` zamenja ikona.

Ker so ikone zanimivosti trenutno tipizirane kot `string`, se tip razširi na
`ReactNode` (v `ResultModal.tsx`, polje `extraFacts` in interni `Fact` tip) — obstoječi
znaki delujejo naprej, spremeni se samo Planinka.

## 2. Bariere (stene) bolj geometrijske

V `PlaninkaGame.tsx` se pregrade rišejo z `rx={thick/2}` (polno zaobljeni konci) in
`opacity 0.85`, dolžine 88 % celice. Sprememba:
- brez zaobljenosti (`rx` odstranjen ali 1 px),
- dolžina razpre celotno stranico celice plus vrzel, da je stena vidno prilepljena
  na rob celice in ne lebdi kot ročica,
- polna barva `var(--foreground)`, debelina ostane vezana na `GAP`.

## 3. Lažje spodnje kontrole

`Korak nazaj` in `Ponastavi` v `GameActionBar`:
- višina `h-11` (44 px) namesto `h-14 md:h-16`,
- diskreten outline slog: 1 px `border-border`, prozorno ozadje, `text-sm font-semibold`,
  besedilo `text-muted-foreground` in `hover:text-foreground`,
- disabled stanje samo `opacity-40` brez bledega bloka polnila,
- gumba nista več raztegnjena na celo širino: centrirana vrstica z `w-auto` gumbi
  (`inline-flex`, `px-4`), tako mreža ostane glavni element.

## Tehnične opombe

Datoteke: nova `src/components/icons/PeakIcon.tsx`, urejena `src/games/PlaninkaGame.tsx`
in razširjen tip v `src/components/ResultModal.tsx`. Brez sprememb igralne logike,
podatkov ali generatorjev.
