# Temni način za celoten Top5ob5

## Cilj
Dodati popoln temni način brez spreminjanja obstoječe identitete, postavitev ali načina igranja. Uporabnik lahko preklopi videz, izbira pa ostane shranjena.

## Kaj bom naredil
- Dodal bom globalni preklop med svetlim in temnim videzom ter ga postavil v zgornje vrstice ključnih zaslonov.
- Privzeto bom upošteval nastavitev naprave, po ročni izbiri pa si bo aplikacija zapomnila uporabnikovo nastavitev.
- Temno paleto bom prilagodil sedanjemu uredniškemu videzu Top5ob5: skoraj črno ozadje, svetlo besedilo, umirjene površine in ohranjene barve posameznih iger.
- Poenotil bom prikaz domače strani, vseh petih dnevnih iger, križank, rezultatov, vodiča, arhiva, prijave, Družb in drugih javnih podstrani.
- Popravil bom igralna polja, opozorila, mehke barvne poudarke in ikone, ki so trenutno vezani na svetlo ozadje.
- Posodobil bom barvo brskalnikove vrstice glede na izbrani način in preprečil napačen svetel preblisk ob odpiranju strani.

## Preverjanje
- Preveril bom svetli in temni prikaz na mobilnem ter namiznem zaslonu.
- Preizkusil bom domačo stran, eno dnevno igro in križanko, vključno s preklopom in osvežitvijo strani.
- Potrdil bom, da igre ostanejo berljive, kontrastne in povsem igralne ter da ni napak pri nalaganju.

## Tehnične podrobnosti
- Tema bo vezana na razred `dark` na korenskem elementu in obstoječe semantične barvne spremenljivke.
- Ročna izbira bo shranjena lokalno; brez izbire se uporabi `prefers-color-scheme`.
- Barve posameznih iger bodo v temnem načinu dobile prilagojene mehke različice, da označena polja ostanejo čitljiva.
