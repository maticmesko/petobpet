# Peterček barv kot vodilo znamke Top5ob5

**Glavno pravilo:** vseh pet barv skupaj = Top5ob5. Ena barva = ena igra. Nikoli mešano.

| Igra | Barva | Hex | Motiv ikone |
|---|---|---|---|
| Povezave | vijolična | `#7C3AED` | štiri povezane točke |
| Časovnica | oranžna | `#EA6B1F` | časovna os / koledar z uro |
| Vijuga | rožnata | `#EC4899` | zavita pot |
| Odmev | **turkizna** | `#0EA5B7` | zvočni val |
| Planinka | zelena | `#15803D` | gora / vzpon |

Preklop (bonus) dobi nevtralno grafitno akcentno barvo (`#334155`), tako da peterček ostaja rezerviran za pet dnevnih iger. Vrstni red barv (vijolična · oranžna · rožnata · turkizna · zelena) je fiksen povsod.

## 1. Popravi barve v tokenih

V `src/styles.css`:
- `--odmev` → turkizna (`#0EA5B7`), `--odmev-soft` → `#DFF4F6` (zamenja obstoječo globoko vijolično, ki se tepe s Povezavami).
- `--povezave` → čistejša vijolična `#7C3AED`, `--povezave-soft` → `#EDE4FE`.
- `--vijuga` → `#EC4899`, `--vijuga-soft` → `#FCE7F1`.
- `--flux` → nevtralen grafit `#334155`, `--flux-soft` → `#E5E9EF` (odvzame turkizno iz Preklopa).
- Časovnica in Planinka ostaneta.

Nobene komponente ne beremo direktno hex vrednosti — vse berejo `var(--<igra>)`, zato spremembe stečejo skozi celotno aplikacijo brez ročnih posegov.

## 2. Nova komponenta `BrandBars`

`src/components/BrandBars.tsx` z eno prop `variant`:

- **`static`** — pet enako obarvanih črt v fiksnem vrstnem redu. Uporabljamo pod logotipom (splash, masthead, footer, share slika).
- **`progress`** — vsaka črta predstavlja eno igro; nerešena je svetlosiva (`--muted`), rešena zasveti v svoji barvi. Uporabljamo kot funkcionalni števec „Današnje uganke N/5".
- **`single`** — ena barva izpostavljena, ostale svetlosive. Uporabljamo v glavi posamezne igre.

Geometrija: 20 × 3 px na črto, 8 px razmik, zaobljeni robovi 2 px — enako razmerje kot v logotipu.

## 3. Kje se peterček pojavi

- **Splash** (`SplashScreen.tsx`): dodamo `static` peterček pod besedni logo.
- **Naslovnica** (`routes/index.tsx`): masthead postane
  ```
  Top5ob5
  ▬ ▬ ▬ ▬ ▬       ← static peterček
  DNEVNA IZDAJA · ŠT. 4
  Danes pripravil Matic M.
  ```
  Nad seznamom „Današnje uganke N/5" pa **`progress`** peterček (funkcionalni števec — nadomesti trenutno prazno vrstico pod odštevalnikom kot vizualni napredek).
- **GameShell**: pod trenutno oznako igre dodamo `single` peterček. Ime igre v glavi tudi obarvano v barvi igre (že delno je).
- **GameCard**: leva rob kartice postane 3 px trak v barvi igre — nadomesti trenutno ikonco okvir.
- **ResultModal (5/5 zaključek)**: `static` peterček nad „Deli rezultat"; deljeno besedilo (canvas / share text) dobi enako peterček signature.
- **EditorialFooter**: `static` peterček tik nad vrstico povezav — subtilno sidro znamke.
- **Družbe dashboard**: naslovi posameznih iger dobijo `single` peterček ob imenu.

## 4. Nove ikonice — enotna družina

Trenutne ikonice imajo pravilne motive, a delujejo nekoliko različno debelo. Prenova (`GameIcon.tsx`):

Skupna pravila za vseh šest ikon:
- viewBox 44×44, zunanji zaobljen kvadrat `rx=10`, `stroke-width=2.5`, brez gradientov, brez senc.
- osnovna risba v `currentColor` (črna), **en sam poudarek** v `var(--<igra>)`.
- oblike dovolj drzne, da so čitljive pri 40–50 px (poenostavimo detajle).

Motivi:

- **Povezave** — štirje kvadratki povezani s tankimi črtami; en kvadratek in ena povezovalna črta v vijolični (poenostavljeno „štiri povezane točke").
- **Časovnica** — vodoravna os s petimi točkami (namesto trenutnega koledarja z uro). Ena točka v oranžni. Bolj berljivo v majhni velikosti.
- **Vijuga** — ista valovita črta, ampak z enakomerno debelino (odstrani obstoječi tanki obrobni kontrast); poudarek: cela črta rožnata.
- **Odmev** — pet enako širokih vertikalnih palic zvočnega vala (sredinske turkizne, robne črne). Poenoti debelino s Povezavami/Časovnico.
- **Planinka** — gora + pot: obris gore črn, pot v zeleni. Odstrani majhno piko na vrhu (v malih velikostih izgine).
- **Preklop** — šestkotna celica z manjšo notranjo celico. Poudarek v grafitni (`--flux`), brez svetlo turkizne podlage (odstranimo `flux-soft` ozadje, da barva ne trka z Odmevom).

Ikonice ostanejo iste komponente, prepiše se le SVG vsebina posamezne veje `switch (game)`.

## 5. Kaj se NE spreminja

- Tipografija (Source Serif 4 + Libre Franklin), črno-beli okvir, uredniški ton.
- Layout naslovnice, GameShell, Družbe — dodamo le `BrandBars`.
- Igralne mehanike, hint sistem, admin panel.

## Seznam sprememb (za razvijalca)

1. `src/styles.css` — posodobiti `--povezave`, `--vijuga`, `--odmev`, `--flux` in njihove `-soft` variante.
2. `src/components/BrandBars.tsx` — nova komponenta z `variant` „static | progress | single".
3. `src/components/icons/GameIcon.tsx` — poenotenje ikonic po zgornjih pravilih.
4. `src/components/SplashScreen.tsx` — vključitev `<BrandBars variant="static" />`.
5. `src/routes/index.tsx` — masthead + `<BrandBars variant="progress" solved={…} />` nad odštevalnikom.
6. `src/components/GameShell.tsx` — `<BrandBars variant="single" game={game.key} />` v glavi.
7. `src/components/GameCard.tsx` — levi barvni trak v barvi igre.
8. `src/components/ResultModal.tsx` — peterček v 5/5 bloku + share slika.
9. `src/components/EditorialFooter.tsx` — peterček nad povezavami.
10. `src/routes/_authenticated/druzbe.$id.tsx` — peterček ob naslovih iger.

Rezultat: kjer koli je uporabnik, vidi isti peterček in v hipu prepozna, katera barva pripada kateri igri. Odmev postane turkizen in ne trka več s Povezavami; turkizna iz logotipa dobi svoje mesto.
