# Admin: prenova Pregleda, Koledarja in Ugank

## 1. Pregled

- **Pokritost za vse igre.** Zdaj so prikazane samo Povezave, Časovnica, Vijuga, Planinka in Odmev. Dodam še Preklop in vse tri križanke (Mini, Midi, Velika skandinavka): koliko jih je v bazi, koliko prostih in do katerega dne so pripravljene. Ločeno se prikaže "obvezne igre" (peterček) in "neobvezne" (Preklop + križanke), da "Kompletno pokrito do" ostane merilo za peterček.
- **Misli v bazi.** Številka 19 prihaja iz stare tabele (praise_lines). Prave misli so uredniške note — teh je v bazi 366. Popravim, da se šteje pravi vir, prikaz bo "366 / 366".
- **Dnevna statistika za vse igre.** Tabela se preseli na novo merilno tabelo poskusov, ki že vsebuje Preklop, in dobi vrstice tudi za križanke. Vrstni red: peterček, nato Preklop, nato križanke; imena so lepa slovenska ("Preklop", "Mini križanka", …), ne surovi ključi.
- **Merjenje križank.** Križanke trenutno niso izmerjene sploh. Dodam enako sledenje kot pri ostalih igrah (začetek, rešitev, namigi, čas) za Mini, Midi in Skandinavko. Podatki bodo od uvedbe naprej; za dneve brez podatkov piše "ni merjeno".
- **Beseda "Flux".** Povsod v adminu zamenjana s "Preklop" (tudi v statistiki in arhivu se stari zapisi prikažejo kot Preklop).

## 2. Koledar (vse za en dan na enem mestu)

- Odstranim barvno pikico za **misel** iz koledarja (misli se urejajo v Komunikaciji) in tudi iz legende.
- Odstranim gumb **"Kopiraj v naslednjih 7 dni"**.
- Na desni panel dneva dodam pod "Odmev — poišči pesem dneva":
  - **Planinka** — izbira eventa + težavnost 1–5 za ta dan.
  - **Preklop** — težavnost 1–5 za ta dan (plošča se ob spremembi zgenerira na novo).
  - **Mini križanka**, **Midi križanka**, **Velika skandinavka** — izbira iz zaloge za ta dan, z možnostjo "vrni v zalogo". Označeno kot neobvezno.
- Koledarske pikice posodobim, da pokažejo tudi Preklop in križanke (majhne, z legendo).
- **Zaščita današnjega dne:** ko je izbran datum današnji (ali starejši), se nad urejanjem prikaže rdeč pas z opozorilom, da je uganka že objavljena. Vsaka sprememba tega dneva zahteva, da v polje vtipkaš `DANES`; brez tega so kontrole zaklenjene. Za prihodnje dneve ostane vse kot doslej.

## 3. Uganke

- Podstran **"Uvoz & eventi"** dobi v isti vrstici zavihkov, kjer so Povezave, Časovnica, Vijuga, Planinka, še: **Preklop**, **Mini**, **Midi**, **Velika skandinavka**.
  - Preklop pokaže mesečni planer (težavnosti 1–5, mreže do 10×10) in seznam plošč.
  - Vsaka križanka pokaže svoj planer (koledar meseca, zaporedne arhivske številke, zaloga) + urejevalnik mreže in namigov + uvoz JSON za to vrsto.
  - Vidnost/urnik neobveznih iger (izklop, dnevi v tednu, točni datumi) se preseli sem, k posamezni igri.
- Gumb **"Planiraj vse"** razširim: poleg peterčka razporedi tudi neuporabljene križanke po vrstah in dopolni manjkajoče dneve Preklopa. Povzetek po igrah v potrditvenem sporočilu.
- Podstran **"Vidnost & uvoz"** izbrišem (vse funkcije so zdaj v "Uvoz & eventi").
- Arhiv ostane, le poimenovanja se poenotijo (Preklop, Mini, Midi, Velika skandinavka).

## Tehnične opombe

- `adminCoverage` razširim z Preklopom (`flux_boards` + `daily_puzzles.flux_board_id`) in križankami (`crossword_puzzles` po variantah), `quotesTotal` preberem iz `editorial_notes` namesto `praise_lines`.
- `adminOverview` preide s tabele `plays` (enum `game_type`, brez križank) na `puzzle_attempts.game_key` (text), kar takoj vključi `preklop` in bodoče `mini`/`midi`/`skandi`.
- Križanke instrumentiram z obstoječimi analitičnimi kavlji (`useGameTracking` ekvivalent) v `CrosswordShell`; v `game_catalog` dodam vrstice `mini`, `midi`, `skandi` (neobvezne, ne štejejo v dnevni cilj) — to zahteva eno migracijo.
- Nova admin server funkcija za nastavitev težavnosti Planinke/Preklopa za posamezen dan (ponovna uporaba `adminUpdateFluxDay` in generatorja Planinke) ter za dodelitev križanke dnevu (`adminSetCrosswordDate`).
- Ključi predpomnilnika (`admin-coverage`, `admin-calendar`, `flux-month`, `crossword-month`) se po vsaki spremembi osvežijo skupaj.
