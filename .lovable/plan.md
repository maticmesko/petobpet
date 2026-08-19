# 5AM Moment — prehod na novo dnevno izdajo

Ob 05:00:00 (Ljubljana) se za ~4,7 s odvije uredniški fullscreen prehod: stara izdaja "ugasne", številka izdaje se zamenja (npr. 27 → 28) in nova, že naložena domača stran se razkrije.

## Kdaj se sproži

- Samo za uporabnika, ki je v tistem trenutku aktivno na domači strani in odštevanje doseže 00:00:00 (zaznamo prehod datuma izdaje, ne ob nalaganju strani).
- Nikoli ob običajnem obisku kasneje zjutraj; po predvajanju se za ta datum zapiše zaznamek, da se ne ponovi.
- `prefers-reduced-motion`: brez animacij — samo kratek statičen temni kader (~900 ms) z novo številko in datumom, nato crossfade.

## Storyboard (skupaj ~4,7 s)

```text
0,00–0,40  homepage se mehko zatemni pod toplo skoraj-črno (#11110F)
0,40–1,10  na sredini: DNEVNA IZDAJA / velika serifna ŠT. 27
           pet barvnih črtic sekvenčno zasveti (levo → desno, opacity + scaleX)
1,10–1,25  ~120 ms popolnoma temen kader ("tick")
1,25–1,85  27 zbledi in gre 8 px navzgor; 28 pride iz 8 px spodaj v isto mesto
1,85–2,60  pet črtic skupen kratek flash (.5 → 1 → .7); pod njim
           NOVA IZDAJA in SREDA, 19. AVGUSTA (majhen uppercase)
2,60–3,40  kader popolnoma miren (hold ~800 ms)
3,40–4,40  reveal: tanka svetla črta potuje od vrha navzdol; nad njo tema,
           pod njo nova svetla domača stran (clip-path na temnem sloju)
4,40–4,70  overlay odstranjen; črtice napredka 0/5 se pojavijo levo → desno
```

Če se `clip-path` maska izkaže za nezanesljivo (starejši Safari), se sloj degradira v elegantni crossfade — enak pogoj kot pri reduced-motion.

## Kaj mora biti pripravljeno pod overlayem

Ob prehodu, še preden se začne reveal, se osveži podatkovni sloj domače strani: nov datum izdaje, nova številka, novih pet iger in ničelni dnevni napredek. Reveal se zgodi šele, ko so novi podatki naloženi (ali po varnostnem timeoutu).

## Tehnične podrobnosti

- Nova komponenta `src/components/FiveAmMoment.tsx`: fiksni `z-[120]` overlay, samo `div`/`span`, CSS transforms in opacity, faze prek `useState` + `setTimeout` (brez canvas, videa, SVG morpha).
- Barvne črtice: obstoječi `DAILY_GAME_KEYS` in `var(--{key})`, enaka geometrija kot `BrandBars` (lg).
- Nov hook `src/lib/use-edition-rollover.ts`: v obstoječem 1 s intervalu na domači strani primerja `getPuzzleDate()` z zadnjim znanim datumom; ob spremembi vrne `{ oldNumber, newNumber, newDate }` in sproži `queryClient.invalidateQueries` za `daily`, `day-stats`, `optional-visibility`; počisti dnevni napredek za nov dan.
- `src/routes/index.tsx`: montira `FiveAmMoment` (izključujoče s 5/5 praznovanjem — če teče praznovanje, se 5AM moment počaka/preskoči), po zaključku pokaže domačo stran in animira črtice napredka.
- Številke izdaje iz obstoječega `puzzleNumber()` v `src/lib/time.ts`; datum prek `formatDateSlovenianGenitiveUpper()`.
- Brez sprememb podatkovnega modela in strežniške logike.

## Predogled brez čakanja na 5:00

Query parameter `?editionPreview=1` na domači strani predvaja celotno sekvenco (v DEV ali z admin žetonom, enak vzorec kot obstoječi `?celebrationPreview=1`). Po implementaciji pošljem povezavo za preizkus.
