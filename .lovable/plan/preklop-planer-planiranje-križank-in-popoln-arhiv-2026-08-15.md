# Preklop planer, planiranje križank in popoln arhiv

## 1. Preklop — mesečni planer (kot Planinka)

Nov razdelek pod **Uganke** z enakim vmesnikom kot Planinka planer:

- izbira meseca, privzeta težavnost (1–5) ali "mešano po dnevu tedna",
- gumba "Generiraj manjkajoče" in "Prepiši cel mesec",
- seznam dni: za vsak dan vidiš dodeljeno uganko in lahko spremeniš težavnost; mreža se ob spremembi znova zgenerira.

Težavnost določa velikost mreže in število potrebnih pritiskov:

| Težavnost | Mreža | Pritiski |
|---|---|---|
| 1 | 4×4 | 4–6 |
| 2 | 5×5 | 6–9 |
| 3 | 6×6 | 9–13 |
| 4 | 8×8 | 13–18 |
| 5 | 10×10 | 18–26 |

Uganke se shranijo v obstoječo tabelo `flux_boards` (že ima stolpec za težavnost) in dodelijo dnevu v koledarju. Igra Preklop bo odslej najprej uporabila načrtovano uganko za ta dan; če je ni, ostane današnji samodejni 4×4 vzorec kot rezerva. Vsaka ustvarjena uganka dobi zaporedno arhivsko številko.

## 2. Križanke — planiranje kot pri obveznih igrah

- Vsaka križanka (Mini, Midi, Skandinavka) dobi **zaporedno številko** po vrsti (ločeni števci za vsako vrsto).
- Nov razdelek "Križanke — planer": mesečni pregled po dnevih za izbrano vrsto — vidiš, katera križanka je objavljena kateri dan, njeno številko in status (osnutek / načrtovano / objavljeno).
- Dodeljevanje in premikanje datuma objave neposredno v planerju; sprostitev datuma vrne križanko v zalogo.
- **Urejanje vsake križanke**: naslov, datum objave, mreža (črna polja in črke) ter namigi za vsak vnos, s preverjanjem skladnosti (dolžine besed, ujemanje z mrežo) pred shranjevanjem. Poleg vizualnega urejanja ostane možnost popravka prek JSON za hitre posege.
- Predogled križanke (kot pri ostalih igrah) iz planerja.

## 3. Arhiv — vse igre

- Filtri v Arhivu se razširijo na **vse igre v sistemu**: Povezave, Časovnica, Vijuga, Odmev, Planinka, **Preklop**, **Mini**, **Midi**, **Skandinavka**.
- Za vse te vrste se prikažejo zaporedna številka, naslov/tema, datum objave in status.
- Obstoječe križanke in Preklop uganke, ki še niso v arhivu, dobijo številke ob prvi uvrstitvi (enkraten dodelilni prehod ob migraciji).

## Tehnične podrobnosti

- **Migracija:** razširitev funkcije `assign_puzzle_number` na tipe `flux`, `mini`, `midi`, `skandi` (CHECK omejitev v `puzzle_archive_entries` jih že dovoljuje); dodani števci v `puzzle_number_counters`; retroaktivna dodelitev številk obstoječim vrsticam `crossword_puzzles` in `flux_boards`; sprožilec `updated_at` ostane nespremenjen.
- **Nove strežniške funkcije** v `src/lib/admin.functions.ts`: `adminFluxMonth`, `adminGenerateFluxMonth`, `adminUpdateFluxDay`, ter `adminCrosswordMonth`, `adminSetCrosswordDate` (obstoja v `bonus.server.ts` — dopolni se z arhivom), `adminGetCrossword`, `adminSaveCrossword`.
- **Generator:** `generateFluxBoard(seed, difficulty)` v `src/lib/generators.ts` (obstoječi `generateFlux` ostane rezerva); rešljivost zagotovljena z naključnimi pritiski iz izhodišča.
- **Branje uganke:** `getDailyBundle` v `src/lib/games.functions.ts` prebere `daily_puzzles.flux_board_id`, sicer generira. `FluxGame` že podpira poljubno velikost mreže; preverimo prikaz pri 10×10 na mobilnem (mreža se skalira).
- **Nove komponente:** `src/components/admin/FluxMonthPlanner.tsx`, `src/components/admin/CrosswordPlanner.tsx`, `src/components/admin/CrosswordEditor.tsx`; vključene v zavihek Uganke (`Neobvezne & križanke` oz. `Uvoz & eventi`).
- **Arhiv:** razširitev `ArchiveGame` tipa in `adminListArchive` (vključno z izvorom naslova/teme za `crossword_puzzles` in `flux_boards`) ter oznak v `src/lib/puzzle-number.ts`.
