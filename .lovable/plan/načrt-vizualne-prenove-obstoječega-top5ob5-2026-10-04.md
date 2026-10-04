# Načrt vizualne prenove obstoječega Top5ob5

## Preverjena osnova

- V paketu ni datotek `docs/rebrand/spec-v8.md` in `docs/rebrand/overrides.md`. Ustrezni vir je `export/LOVABLE-NAVODILA.md`, prioritete pa določata `export/01-PROMPTI-ZA-LOVABLE.md` in `export/00-PREBERI-NAJPREJ.md`.
- V8 pisna specifikacija je merodajna za barve, pisave in teže. Telefonski posnetki V8 določajo mobilno postavitev; tablični/namizni posnetki določajo postavitev, vendar se njihove stare barve in teže nadomestijo z V8 vrednostmi.
- Projekt uporablja TanStack Start/Router, React 19 in Tailwind CSS 4.2. Globalni tokeni so v `src/styles.css`; Source Serif 4 in Libre Franklin se že nalagata v `src/routes/__root.tsx`.
- Obstoječa naslovnica je bila preverjena v predogledu. Jedro aplikacije, podatki, analitika in shranjevanje ostanejo nedotaknjeni med sklopi A–D.

## Referenca → obstoječa izvedba → sprememba

| Del reference | Dejanska obstoječa datoteka/komponenta | Potrebna sprememba | Vrsta |
|---|---|---|---|
| V8 barve, tipografija, mere | `src/styles.css`, `src/routes/__root.tsx` | Nastaviti točne V8 svetle/temne tokene (`#FBFAF7`, `#1A1A1A`, dodatne igre, `tile`, `dim`, `danger`), omejiti teže na 400/700/800/900 in odpraviti globalno povečevanje mer tam, kjer ruši prototip | Samo videz |
| Skupni gradniki | `BrandBars`, `ThemeToggle`, `GameCard`, obstoječi modalni prikazi in obvestila | Dodati `SectionHeader`; poenotiti gumbe, liste/okna, obvestila in navigacijo po V8; brez novih paketov | Samo videz, razen navigacijskih gradnikov |
| Naslovnica | `src/routes/index.tsx`, `GameCard`, `HomeArchiveSections`, `StreakLine`, `EditorialFooter` | Telefon po V8 seznamu; tablica/desktop po ustreznih posnetkih; mehke polne podlage vrstic, mobilni spodnji zavihki in namizna zgornja navigacija | Samo videz |
| Dnevnih pet | `game-config.ts`, `GameCard.tsx`, `BrandBars.tsx` | Ohraniti vrstni red Povezave, Časovnica, Vijuga, Odmev, Planinka ter obstoječe stanje/reševanje; uskladiti kartice, oznako naslednje igre in napredek | Samo videz |
| Enoten uvod igre | `src/routes/igra.$game.tsx`, `GameExplainer.tsx`, `HowToStory.tsx` | Uvesti skupni `GameWelcome`; igra se začne šele z »Igraj«, pravila samo ročno. Trenutni `GameExplainer` igro zažene takoj in ob prvem obisku sam odpre zgodbo | Nova uporabniška funkcionalnost brez spremembe logike igre |
| Glava in dejanja igre | `GameShell.tsx`, `GameActionBar.tsx`, `ElapsedTimer.tsx` | Uskladiti skupno glavo, napredek, gumbe in sporočila; ohraniti merjenje, namige, 10-sekundni premor in zaklenjeno prilagajanje zaslonu | Samo videz |
| Pravila | `HowToStory.tsx`, `explainer/*`, `/kako-igrati` | Preobleči v V8 spodnji list/okno in uskladiti potrjena besedila brez samodejnega odpiranja | Videz in dogovorjena sprememba toka |
| Rezultat in deljenje | `ResultModal.tsx`, `GameCompletion.tsx`, `SolveBurst.tsx`, `ShareSheet.tsx`, `share.ts` | Enoten V8 rezultat za dnevne in dodatne igre, štiri polja in naslednja igra; ohraniti dejanske rezultate, zaklep prvega zaključka, anketo in deljenje | Predvsem videz; poenoten vmesnik komponent |
| Povezave | `src/games/PovezaveGame.tsx` | V8 ploščice, skupine, izbire in akcijska vrstica | Samo videz |
| Časovnica | `src/games/CasovnicaGame.tsx` | V8 dogodki, vrstni red, poudarki in dejstva | Samo videz |
| Vijuga | `src/games/VijugaGame.tsx` | V8 mreža, pot, seznam besed in odzivna velikost | Samo videz |
| Odmev | `src/games/OdmevGame.tsx` | V8 predvajalnik, izbire in razkritje; audio tok ostane nespremenjen | Samo videz |
| Planinka | `src/games/PlaninkaGame.tsx` | V8 mreža, markacije, stene in pot; obstoječi 7×7 podatki ter namigi ostanejo | Samo videz |
| Arhiv | `/arhiv`, `src/routes/arhiv.tsx`, `archive.functions.ts`, `archive-progress.ts` | Prenoviti koledar, filtre in skupini »Dnevnih pet«/»Druge igre«; uporabiti resnične objave, ne vzorčnih datumov | Videz; filtriranje po obstoječih podatkih je manjša funkcionalna dopolnitev |
| Dodatne igre | `/krizanka/$variant`, `CrosswordShell`, `NumberedGrid`, `SkandiGrid`; Preklop na `/igra/flux` | Prenoviti Mini, Midi, Skandi in Preklop; ohraniti obstoječe poti in podatke. Referenčna pot `/preklop` ne obstaja | Samo videz |
| Statistika | Pot `/statistika` ne obstaja; podatki so v `plays`, `puzzle_attempts` in obstoječih funkcijah za primerjave | Najprej določiti metrike iz resničnih podatkov, nato ustvariti stran; ničesar ne izmišljati | Nova funkcionalnost |
| Zbirke | Ni poti, modela ali logike za zbirke Povezav/Sudoku | Zahteva nov podatkovni in produktni sklop | Nova funkcionalnost, odloženo |
| Objavni datumi | `daily_puzzles.puzzle_date`, `puzzle_archive_entries.publication_date`, `crossword_puzzles.publication_date`, `crossword_schedule` | Arhiv lahko že izhaja iz resničnih datumov; poenoten `schedule.ts` ni nujen, dokler obstoječi viri zadoščajo | Obstoječi podatki; morebitna funkcionalna poenotitev |
| Nove igre | Sudoku, Lestvica, Mozaik, Cvetober in Kraljice nimajo poti ali igralnih komponent | Vsaka zahteva svojo logiko, podatke, pot, uvod in rezultat; brez demo vrstic | Nova funkcionalnost, odloženo |
| Naročnina in plačila | Ni `Paywall`, naročniškega stanja, checkouta ali plačilne povezave | Ločen produktni sklop po potrditvi pravil dostopa in cen; ne vpliva na A–D | Nova funkcionalnost, odloženo |

## Zaporedje izvedbe

### A) Tokeni, skupni gradniki in naslovnica

1. Posodobiti V8 svetle in temne semantične tokene, tipografske teže, radije, črte in razmike.
2. Poenotiti `BrandBars`, gumbe, okna/liste, obvestila, `ThemeToggle` in dodati mali `SectionHeader`.
3. Prenoviti naslovnico in `GameCard`: mobilni seznam po V8, tablična/namizna razporeditev po posnetkih z V8 vrednostmi.
4. Ohraniti obstoječe poizvedbe, dnevni napredek, odštevanje, arhivske predloge, Družbe, sliko dneva, analitiko in 5/5 praznovanje.

### B) Skupni uvod, glava, pravila in rezultat

1. Dodati `GameWelcome` pred vsako še nerešeno igro; »Pravila« se odprejo samo na klik.
2. Prenoviti `GameShell`, `CrosswordShell`, akcijsko vrstico in časovnik brez posega v namige ali merjenje.
3. Prenoviti `HowToStory` in stran `/kako-igrati`.
4. Poenotiti `ResultModal`/`ShareSheet` za dnevne in obstoječe dodatne igre ter ohraniti resnične statistike in rezultat prvega zaključka.

### C) Vizualni prikaz posameznih dnevnih iger

Vsako igro obdelati in preveriti ločeno: Povezave, Časovnica, Vijuga, Odmev, Planinka. Spreminjati le prikaz; reševanje, točkovanje, namige, zvok, shranjen napredek, identifikatorje in analitiko pustiti nespremenjene.

### D) Arhiv in obstoječe dodatne igre

1. Prenoviti `/arhiv` z resničnimi dnevi/objavami, filtri in ločenima skupinama.
2. Prenoviti Mini, Midi, Skandi in Preklop na obstoječih poteh.
3. Ohraniti lokalni arhivski napredek in obstoječi dnevni napredek; brez migracij.

### E) Manjkajoče podatkovne funkcije in nove igre — izven A–D

- **Statistika:** podatkovna osnova delno obstaja, uporabniška stran in potrjen nabor metrik ne.
- **Zbirke:** ni modela, vsebine ali logike.
- **Sudoku, Lestvica, Mozaik, Cvetober, Kraljice:** nimajo produkcijskih poti/logike/podatkov. HTML reference so specifikacija, ne produkcijski podatki.
- **Objavni datumi:** obstajajo za trenutne dnevne igre in križanke; za nove igre še ne.
- Vsako od teh področij zahteva ločen načrt in izrecno odobritev pred spremembo podatkovne baze.

### F) Naročnina in plačila — ločen prihodnji sklop

Najprej opredeliti naročniško stanje, upravičenja, brezplačne izjeme in obnovitev; nato dodati zaklepanje ter šele nazadnje plačila. Trenutno ni naročniškega ali plačilnega sistema, zato se v vizualnih sklopih A–D ne prikazujejo ključavnice, cene ali lažna naročnina.

## Preverjanje vsakega sklopa

- Primerjava z ustreznim telefonskim V8 posnetkom ter tabličnim/namiznim posnetkom pri mejah `<768`, `768–1279`, `≥1280`.
- Svetli način je privzet; temni se vključi samo ročno in mora delovati na vsakem spremenjenem zaslonu.
- Preizkus centralnega toka: odprtje igre, začetek, pravila, namig, nadaljevanje shranjenega napredka, zaključek, deljenje in vrnitev.
- Brez prekrivanja, odrezanega besedila ali praznih igralnih površin; preverjeni tudi kratki zasloni in safe-area.
- Po vsakem sklopu pregled napak predogleda in kratek zapis spremenjenih datotek ter opravljenih preverjanj.
