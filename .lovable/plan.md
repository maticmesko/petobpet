## Cilj
Uredniški polish naslovnice: manj ponovitev, jasnejša hierarhija, toplejše ozadje.

## 1) `src/components/GameCard.tsx` — poenostavi vrstice
- Odstrani status eyebrow ("REŠENO"/"V teku") nad naslovom.
- Odstrani desni CTA napis (IGRAJ / NADALJUJ / REZULTAT).
- Nova struktura vrstice (cela vrstica ostane klikljiva):
  - levo: barvna črtica + ikona (nespremenjeno),
  - sredina: ime igre; pod njim tanek podnapis:
    - rešeno → `✓ 5:07` (siv, tabular),
    - v teku → "V teku" (siv),
    - todo → `game.shortHow` ali "N igralcev danes" (siv).
  - desno: majhen chevron `›` (siv, ne bold, ne uppercase). Pri todo lahko ostane isti chevron — enotno.
- Odstrani `eyebrow` na cardu; naslov ostane serif. Poskrbi da dolgi naslovi (Časovnica) ne trkajo z desno – uporabi `min-w-0` in `truncate` kjer je smiselno; chevron `shrink-0`.

## 2) `src/routes/index.tsx` — hierarhija
- Datum (`formatDateSlovenianGenitiveUpper`): pusti eyebrow ampak `text-muted-foreground`, brez hover na foreground (mirnejši).
- "MOJE DRUŽBE / DRUŽBE" link: naj bo `text-foreground` (črn, ker je klikljiv), z majhno puščico `→`.
- Naslov sekcije "DANAŠNJE UGANKE": ostane močan eyebrow črn, a povečaj težo/velikost rahlo (npr. `text-xs` namesto 0.6875rem s tighter tracking) — bolj jasen anchor.
- Progress "N/5" desno: manjši, `text-muted-foreground`, manjši letter-spacing.
- Podobno "POSKUSI TUDI" in "DRUŽBE" sekcije: naslovi črni, meta desno siva.

## 3) `src/styles.css` — toplejše papirnato ozadje
- `--background` iz `oklch(1 0 0)` → papirnat ton približno `#FCFBF8` (v oklch nekje `oklch(0.985 0.004 85)`).
- `--card` ostane bela `oklch(1 0 0)` (kartice za countdown/5/5 ostanejo malenkost svetlejše od ozadja — subtilna hierarhija).
- Brez sprememb v dark mode.
- Preveri kontraste in obrobe (rule-top/rule-bottom uporabljajo `--foreground`, kar ostane črno — OK).

## 4) Uredi eyebrow globalno (opcijsko, minimalno)
- V `@utility eyebrow` zmanjšaj tracking pri statusih znotraj kartic ni več relevantno (odstranjeno v točki 1). Sam utility pustimo — uporablja se še za sekcijske labele in datum.

## Kaj se NE spreminja
- Ikone, barvne črtice, brand bars, countdown blok, footer.
- Logika stanj in podatkov v `index.tsx` (le vizualne razrede).
- Ostale strani (družbe, igre) ostanejo nespremenjene.
