# Enoten uredniški oblikovni sistem za Top5 ob 5

Cilj: pet iger + domača stran naj delujejo kot en sistem, ne šest sorodnih. Delo je izključno vizualno — igralna logika, backend in admin ostanejo nedotaknjeni.

## 1. Ikone iger (največja sprememba)

Zamenjam vse emoji z enotnim setom SVG ikon v slogu naloženih referenc (tanka črna obroba ~2.5px, en barvni akcent iz barve igre, brez senc, brez fillov).

Nove SVG komponente v `src/components/icons/`:
- `PovezaveIcon` — štirje zaobljeni kvadrati povezani z linijami (vijolična referenca)
- `CasovnicaIcon` — koledar + ura (oranžni akcent)
- `VijugaIcon` — valovita črta z rožnatim srednjim segmentom
- `PlaninkaIcon` — dvojni vrh z zeleno potjo
- `OdmevIcon` — audio waveform, temno-vijolični srednji stolpci
- `PreklopIcon` — obstoječi šestkotnik prerišem v enakem slogu

Uporaba: nova `<GameIcon game={key} size={...} />` komponenta zamenja vse emoji uporabe (homepage, game headers, ResultModal, admin preview, GameCard).

## 2. Barvni tokeni — ena barva na igro

V `src/styles.css` prevežem tokene:

```
--povezave: temno modro-vijolična
--casovnica: oranžna
--vijuga: rožnata
--planinka: zelena
--odmev: temnejša vijolična (drugačna od povezave)
--preklop: obstoječa
```

Za vsako igro dodam `--<game>-soft` (svetla varianta za ozadja/disabled). Vse referenced barvne uporabe (ikona, ime, aktivno stanje, gumb) črpajo iz iste spremenljivke. Odstranim rumeno ikono Povezav in dvojno identiteto.

## 3. Enoten sistem gumbov

Nova komponenta `src/components/ui/GameButton.tsx` s tremi varinatami:

- **primary**: `h-14`, barva igre, bel bold napis 18px, radius `rounded-2xl` (16px), ikona levo
- **secondary**: `h-14`, belo ozadje, 1.5px črna obroba, črn bold napis, radius 16px, ikona levo
- **disabled**: svetlo sivo ozadje, siv napis, brez obrobe

Zamenjam vse ad-hoc gumbe v vseh šestih igrah + ResultModal + GameShell. Ikone vedno levo od napisa (`Premešaj`, `Počisti`, `Korak nazaj`, `Ponastavi`, `Predvajaj`, `Ugani`).

## 4. Enoten radius sistem

Uvedem CSS spremenljivke:
```
--r-cell: 8px    (igralne celice: Povezave, Vijuga, Planinka)
--r-card: 16px   (kartice, večji bloki)
--r-input: 12px  (vnosna polja)
--r-btn: 16px    (gumbi)
```
Popravim vsa mesta z random vrednostmi (Odmev kartica, Povezave ploščice, Casovnica kartice, itd.). Odstranim sence okoli Planinka številčnih krogcev, naredim jih ploske.

## 5. Fiksna zgornja navigacija

Popravim `GameShell` (in Odmev, ki nima hint gumba) tako, da ima glava vedno isti raster:

```
[DOMOV]  ····  [ČAS]  [NAMIG]  [RAZKRIJ]
```

Za Odmev prikažem `NAMIG` kot disabled (siv, ne-kliknilen) namesto da bi ga skril — postavitev ostane stabilna. Preverim, da vsaka igra uporablja `GameShell` in nič od tega ne overrida lokalno.

## 6. Vertikalni razmiki

V `GameShell` fiksiram: `header → hairline → eyebrow → title → hairline → 32px → status/surface`. Med gumbi 16px, med sklopi 24px. Vse igre uporabljajo enak wrapper spacing (odstranim per-game `space-y-*` odstopanja).

## 7. Napredek / status

Pod naslovom v vsaki igri dodam `<GameStatus />` slot v enotnem slogu (majhna verzalka + tabular številka), različna vsebina:
- Povezave: `0 / 4 skupin`
- Časovnica: `0 / 5 pravilnih`
- Vijuga: `0 / N besed`
- Planinka: `0 / N²`
- Odmev: `POSKUS 2 OD 6 · 0,5 s`

Tipografija in položaj enaka; vizualizacija (bar/kvadratki) sme ostati različna.

## 8. Tipografska lestvica

Dodam utility razrede v `styles.css`:
- `.game-title`: Source Serif 4, 44px (clamp 36–48), line-height 1.02, z auto-shrink na dolge naslove (`text-balance`, `[&:has(>span:nth-child(20))]` fallback ni potreben — uporabim `clamp`)
- `.eyebrow`: 18px bold uppercase, letter-spacing 0.12em
- `.game-body`: 18px
- `.game-instructions`: 16px muted
- `.game-btn`: 18px bold

Aplikiram povsod, kjer naslovi trenutno uporabljajo random velikosti.

## 9. Domača stran — manjše prilagoditve

- Zmanjšam navpični prostor okoli odštevalnika
- Poravnam vse `REŠI →` na isto osnovno črto (grid namesto flex)
- Preverim, da so barvne črte enake debeline
- `0 rešitev danes` → `Danes še brez rešitev` (če count=0) sicer `Danes rešilo N igralcev`

## 10. Igre — konkretne posamične spremembe

**Povezave**: ikona vijolična, aktivni izbrani = barva igre, ploščice radius 8px, gumbi v novi sistem.

**Časovnica**: nižje kartice, tanjše obrobe, številke brez sivih krogov, gumba gor/dol manjša z isto barvo/radiusom.

**Vijuga**: `Počisti` sekundarni gumb, oznake dolžin besed bolj tipografske (verzalke, brez izrazitega blokovnega ozadja).

**Planinka**: odstranim sence in 3D videz krogcev, mreža enaka kot Vijuga, `Korak nazaj` in `Ponastavi` sekundarna gumba.

**Odmev**: dodam NAMIG placeholder v glavo, status v enotni obliki `POSKUS 2 OD 6 · 0,5 s`, primarni gumb temnejša vijolična, poskusni kvadratki (emoji grid) manj barviti — nadomestim s sivimi/barvo-igre kvadratki brez emojijev, vnos in kartica enakega radiusa.

## Tehnično

- Nove datoteke: `src/components/icons/{Povezave,Casovnica,Vijuga,Planinka,Odmev,Preklop}Icon.tsx`, `src/components/icons/GameIcon.tsx`, `src/components/ui/GameButton.tsx`, po potrebi `src/components/GameStatus.tsx`.
- Urejene: `src/styles.css` (tokeni, radiusi, tipografija), `src/components/GameShell.tsx`, `src/components/GameCard.tsx`, `src/components/ResultModal.tsx`, vseh 6 iger v `src/games/*`, `src/routes/index.tsx`, `src/routes/admin.index.tsx` (samo tam, kjer se prikazujejo emoji).
- `src/lib/game-config.ts`: `emoji` polje ostane za backward compat, a v UI ga zamenjam z `GameIcon`.
- Brez sprememb backendovske logike, admin funkcionalnosti, `game-config.ts` semantike ali podatkovnih shem.

## Kaj NE spreminjam

- Mehanike iger, namige, časovnike, admin panel, backend/RLS, points/scoring, družbe.
