# Arhiv 6.12 in Preklop 6.15

## Arhiv

- Tedenski izbirnik zamenjam z mesečnim koledarjem iz reference. Izbrani datum ostane v obstoječem parametru `?d=YYYY-MM-DD`, zato delujejo neposredne povezave in ponovni nalaganje strani.
- Dodam vodoravne filtre za vse dejansko obstoječe igre: dnevnih pet, Preklop ter Mini, Midi in Skandinavko. Filter spremeni poudarek pik in seznam izbranega dne, ne pa podatkov.
- Pike, prazni dnevi, prihodnji dnevi in število iger bodo izračunani iz resničnih dnevnih dodelitev, pesmi, plošč Preklopa in urnika križank. Ne bom predpostavljal generičnega urnika ali dodajal vzorčnih objav.
- Pod koledarjem igre razdelim v »Dnevnih pet« in »Druge igre« ter uporabim obstoječe ikone, barve, naslove/teme, stanje rešitve in prave povezave.
- Arhiv ostane brez naročniškega zaklepanja. Ker trenutni arhivski vir ne vrača točk posamezne rešitve, bo rešena vrstica prikazala »Rešeno«, ne izmišljene vrednosti.
- Obstoječa pravila, da arhivsko igranje ne vpliva na niz in lestvice, ostanejo nespremenjena.

## Preklop

- Ohranimo pot `/igra/flux`, reševanje, namige, 30-sekundno kazen, shranjen napredek, rezultat in deljenje.
- Igralno površino uskladim z 6.15: sredinsko navodilo, mreža s 7 px razmiki in 10 px radijem, prižgana polja v barvi Preklopa, ugasnjena v nevtralni podlagi, napis »Poteze« in obrobljen gumb »Ponastavi«.
- Mreža ostane prilagodljiva tudi za obstoječe načrtovane velikosti od 4×4 do 10×10; pri 5×5 sledi referenčni največji širini 330 px.

## Obstoječe dodatne igre

- Pregled je potrdil Mini, Midi in Skandinavko. V tem koraku jih vključim v nov arhiv in ohranim njihove obstoječe poti ter urnike.
- Njihovih igralnih mrež ne prenavljam v okviru zahteve 6.15; to bi bil ločen vizualni sklop 6.14.

## Preverjanje

- Arhiv: prejšnji/naslednji mesec, prihodnji dnevi, dnevi brez objav, vsi filtri, izbira dneva, odprtje dnevne igre/Preklopa/križanke in ponovno naložen URL.
- Preklop: pritisk polja, namig, ponastavitev, nadaljevanje shranjene igre in zaključni rezultat.
- Vizualno preverim 390, 834 in 1440 px v svetlem in temnem načinu ter odpravim prelive in napake v tem obsegu.
