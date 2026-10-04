# Poravnava tipografskih tež in ikon

## Izvedba
- V javnem uporabniškem vmesniku zamenjam teži 500 in 600 z dovoljenimi V8 težami 400, 700 ali 800 glede na hierarhijo besedila.
- Administrativni vmesnik in neuporabljeni osnovni gradniki ostanejo nespremenjeni, ker niso del V8 prenove javne aplikacije.
- Slikovnim ikonam obstoječih iger v temnem načinu dodam natančen filter `invert(1) hue-rotate(180deg)`; v svetlem načinu ostanejo nespremenjene.
- Preverim naslovnico in igralno stran v svetlem ter temnem načinu in potrdim, da ni napak pri sestavi.

## Tehnične podrobnosti
- Teže bom popravil le na dejansko uporabljenih javnih komponentah in straneh, ne v ločenem admin slogu.
- Filter bo omejen na grafike v skupni komponenti ikon iger, zato ne vpliva na fotografije, oglase ali križankarske SVG ikone.
