## Cilj
Planinka naj bo bolj podobna LinkedIn Zipu: število markacij naj gre do ~14, mreža pa naj se za isto težavnost razlikuje iz dneva v dan (ne vedno enaka velikost).

## Sprememba logike (samo `src/lib/generators.ts`)

Nadomestimo fiksno `DIFFICULTY_TABLE` z **razponi**, iz katerih dnevni seed determinstično izbere N in število markacij. Tako isti datum + težavnost = ista mreža za vse igralce, a med dnevi se velikost in gostota markacij spreminjata.

Novi razponi (N × N, markacije):

| Težavnost | N razpon | markacije razpon |
|---|---|---|
| 1 | 5–6 | 4–5 |
| 2 | 6–7 | 5–7 |
| 3 | 7–8 | 6–9 |
| 4 | 8–9 | 8–11 |
| 5 | 9–10 | 10–14 |

Markacije so vedno omejene na `min(range_max, floor(N*N / 4))`, tako da ostanejo razumno razporejene po Hamiltonovi poti (trenutna logika `step = (SIZE-1)/(checkpoints-1)` ostane).

Izbor je iz dnevnega seeda (`hashSeed("planinka-shape:" + dateStr + ":" + difficulty)`), ločenega od seeda za pot, da urejanje težavnosti ne poruši že rešenih dnevov po nepotrebnem.

`opts.N` in `opts.checkpoints` še vedno lahko prekrijeta izbor (za admin preview / testiranje).

## Prilagoditve na igralni strani

- `src/games/PlaninkaGame.tsx` — `CELL` velikost razširimo na N=5..10: `CELL = N<=5 ? 55 : N===6 ? 48 : N===7 ? 42 : N===8 ? 38 : N===9 ? 34 : 30`. Ostala logika (drag, poti, namigi) je neodvisna od N.
- `src/components/admin/PlaninkaEditor.tsx` — posodobimo pomoč pod drsnikom težavnosti: opis navede razpone namesto fiksnih vrednosti (npr. "1 = manjše mreže (5–6) s 4–5 postojankami · 5 = velike mreže (9–10) z do 14 postojankami").

## Kaj se NE spremeni

- Shema tabel, admin editor polja, ResultModal, peak katalog.
- Deterministika: isti datum + težavnost daje isti board.
- Backbite generator ostane; le N in število točk sta variabilna.

## Tehnične podrobnosti

- Nov seed key: `planinka-shape:<date>:<difficulty>` — ločen od `planinka:<date>:<N>:<checkpoints>`, da spremembe oblik ne premikajo že obstoječih poti za dani (N, k).
- Zgornja meja `checkpoints ≤ floor(N²/4)` prepreči preveč gostih markacij na majhnih mrežah.
- `CELL` sprememba drži skupno velikost table v mobilnem viewportu (N=10 ≈ 300 + 9·4 = 336 px, znotraj 375 px širine).
