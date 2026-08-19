# 5AM Moment — pompozna luxury NYT različica

Prenova obstoječega 5AM Momenta: namesto kratke sekvence s številko izdaje dobimo ~8-sekundni obred z veliko belo uro na temni, zamegljeni podlagi.

## Kako bo izgledalo

1. **04:59:57 — zamegljenje**
   Domača stran se za trenutek zamegli (blur + potemnitev na toplo skoraj črno #11110F, ~0.6 s prehod). Vsebina spodaj ostane vidna, a mehka.

2. **Ura in ozadje (04:59:57 → 05:00:00)**
   Na sredini se pojavi velika bela ura v serifni editorialni pisavi z realnim časom `04:59:58`, `04:59:59` … (tabularne številke, brez poskakovanja).
   V ozadju se v počasnem ritmu prelivajo zamegljene kartice petih iger včerajšnje izdaje — ena za drugo, mirno in luksuzno.
   Zadnje tri sekunde: ura rahlo zasije, pet barvnih črtic pod njo se zaporedno prižge.

3. **05:00:00 — menjava izdaje**
   Stara izdaja se razblini (zamegljene kartice zbledijo navzgor), pod temno plastjo se naloži nova izdaja: nov datum, nova številka, pet novih iger, ponastavljen dnevni napredek.
   Ura teče naprej: `05:00:01`, `:02`, `:03`, `:04` — v tem času se pod površjo tiho dokonča nalaganje.
   Ob `05:00:00` kratek bel utrip vseh petih črtic in pod uro se izpiše nov datum ter `ŠT. 28`.

4. **05:00:05 — minimizacija**
   Velika ura se skrči in premakne v pozicijo naslova izdaje (`ŠT. 28`) na novi domači strani, blur se razblini, temna plast izgine. Konča se v natanko takem stanju, kot je stran videti normalno.

## Robni primeri

- `prefers-reduced-motion`: brez blura in animacij — samo statična ura, kratek crossfade v novo izdajo.
- Če nova izdaja ni naložena do `05:00:05`, ura teče naprej (`:06`, `:07`), dokler podatki niso pripravljeni; šele nato minimizacija.
- Prikaže se samo uporabnikom, ki so aktivno na strani ob prehodu — nikoli tistim, ki odprejo stran pozneje.
- Splash screen ima prednost: sekvenca se oboroži šele, ko splash izgine.
- Demo ostane: `?editionPreview=1` (takoj), `?debug5am=1` (gumb), `window.trigger5am()` — demo se začne 3 s pred simuliranim prehodom, enako kot v živo.

## Tehnično

- `src/lib/use-edition-rollover.ts`: poleg zaznave prehoda datuma doda **pre-roll** — vsako sekundo preveri ljubljanski čas in ob `04:59:57` postavi stanje `arming`, tako da se overlay pojavi pred prehodom. Demo pot simulira isti T−3 s začetek.
- `src/components/FiveAmMoment.tsx`: prepis na fazni stroj `blur → clock → swap → hold → minimize → done`, gnan z `requestAnimationFrame` in realnim ljubljanskim časom (ne s fiksnimi `setTimeout` zamiki), da se ura ujema z resničnim časom.
  - Ura: `var(--font-serif)`, `font-variant-numeric: tabular-nums`, bela (`#FCFBF8`), `clamp()` velikost za mobilno-prvo postavitev, `text-shadow` za nežen sijaj.
  - Minimizacija: CSS `transform: scale()` + `translate()` iz sredine v izmerjeno pozicijo naslova izdaje (ref na element v `src/routes/index.tsx`, `getBoundingClientRect`), s crossfadom na pravi naslov ob koncu.
  - Ozadje: zamegljena plast s ponovljenimi imeni/karticami iger, ki rotirajo prek `opacity`/`translateY` — samo CSS transformi in opacity, brez canvasa in SVG morphinga.
- `src/routes/index.tsx`: doda `ref` na naslov izdaje in `blurred` razred na vsebino, ko je moment aktiven (`filter: blur(...)` na ovoju vsebine, ne na overlayu).
- Invalidacija poizvedb (`daily`, `day-stats`, `optional-visibility`) in `pruneOldProgress` se sprožita ob `05:00:00`, torej med temnim kadrom — tako je nova stran pripravljena pred razkritjem.
- Skupno trajanje: ~8 s (3 s pred + 5 s po), spoštuje safe-area in ne blokira scrolla po zaključku.
