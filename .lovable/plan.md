# Premium polish: sticky CTA, unified buttons, kopija, po igrah

Velik, a strukturiran sklop popravkov. Razdeljeno v 6 delov po prioriteti — prvi trije rešijo največje težave (skriti gumbi v Safariju, kaos gumbov, slovnica).

## 1. Sticky spodnja akcijska vrstica (največja prioriteta)

Trenutno so »Potrdi razporeditev« (Časovnica), »Počisti« (Vijuga) in »Korak nazaj/Ponastavi« (Planinka) pod Safarijevo spodnjo vrstico.

- Nova komponenta `src/components/GameActionBar.tsx`: `position: sticky; bottom: 0` z `env(safe-area-inset-bottom)` paddingom in belim/gradientnim fadom navzgor, da vsebina za njim ne moti.
- Uporabi jo v `CasovnicaGame`, `VijugaGame`, `PlaninkaGame`, `PovezaveGame`, `OdmevGame`, `FluxGame`. Primarni CTA vedno v tej vrstici.
- `GameShell` doda `pb-[env(safe-area-inset-bottom)]` in dovolj `pb-` prostora, da sticky vrstica nikoli ne prekrije zadnjega elementa vsebine.
- Testirano na iPhone SE (375), iPhone 14 (390), Android (360) prek Playwright viewport check.

## 2. Enoten sistem gumbov

`src/components/ui/GameButton.tsx` razširim v edino komponento za vse gumbe v aplikaciji, s tremi variantami:

- `primary` — polna barva igre ali `--foreground`, bela pisava, radij 12px, višina 56px (mobile) / 64px (md+).
- `secondary` — bela podlaga, črn 1.5px rob, črn tekst, ista višina in radij.
- `text` — brez okvirja, puščica » desno, brez podčrtaja privzeto.

Disabled: `opacity: 0.55` + `bg-muted` + `text-foreground/70` — vedno berljivo, nikoli skoraj nevidno. Odstranim mešane sloge (podčrtan »Prijavi se«, vijolični Odmev CTA, siva »Počisti«).

Zamenjava v: `prijava.tsx`, `OdmevGame`, `VijugaGame` (Počisti = secondary), `PovezaveGame` (Premešaj = secondary, Potrdi = primary), `PlaninkaGame` (Korak nazaj / Ponastavi = secondary), naslovnica CTA-ji.

## 3. Kopija, slovnica, tipografija

Globalna zamenjava skozi codebase:

- `N°4` → `ŠT. 4`; `N°1` → `ŠT. 1` (`index.tsx`, `GameShell.tsx`).
- `0.1S` → `0,1 s`; »Predvajaj 0.1s odlomek« → »Predvajaj 0,1-sekundni odlomek« (`OdmevGame`).
- Slovnica množin za rešitve: helper `pluralizeSolutions(n)` → 1 rešitev / 2 rešitvi / 3–4 rešitve / 5+ rešitev.
- **Skrij števec pod pragom 25**: pod imenom igre kratek opis igre namesto »N rešitev«. Slovarček v `game-config.ts` (`tagline` že obstaja — dodam novo polje `shortHow`):
  - Povezave: »Razvrsti 16 pojmov v štiri skupine.«
  - Časovnica: »Postavi pet dogodkov v pravi vrstni red.«
  - Vijuga: »Poišči besede v mreži črk.«
  - Odmev: »Prepoznaj skladbo po kratkem odlomku.«
  - Planinka: »Poveži koče z neprekinjeno potjo.«
  - Preklop: »Ugasni vse luči.«
- Masthead razbijem v dve vrstici: `DNEVNA IZDAJA · ŠT. 4` / `Danes pripravil Matic M.` (serifno, ne verzalke).
- Vse `tabular-nums` na časovnih/številčnih izpisih (timer, odštevalnik, števci).

## 4. Igralni okvir (GameShell)

- »NAMIG« ni več stalno podčrtan; podčrta se le, ko je aktivno prikazan namig, sicer navaden text-gumb s puščico.
- »RAZKRIJ« → potrditveni dialog: »S tem bo igra označena kot predana. Želiš razkriti rešitev?« (`AlertDialog` iz shadcn).
- V rezultatu ločim: `solved && !gaveUp` vs `gaveUp` — »predana« ni enako kot »rešena«: `ResultModal` že to loči, poskrbim, da tudi statistika/deljenje razlikuje.
- Tanka enotna ločnica: `--hairline: 1px solid var(--border)`; preverim vse `border-t/border-b` da uporabljajo isto barvo/debelino.

## 5. Po igrah

**Povezave**
- Izbrano stanje: debel črn rob + rahel scale, ne le barvna sprememba.
- Nad Potrdi: »Izbrane 3 od 4« (dinamično).
- Napačen poskus: 250ms shake + subtle red flash, brez zvoka.
- Disabled Potrdi: uporabi enoten disabled slog (točka 2).
- Rešene skupine v natanko `--game color`, brez dodatnih barv.
- Celice: radij 8px (že v CSS var `--r-cell`), preverim da je dosledno.

**Časovnica**
- Odstranim puščice ▲/▼, dodam vidno drag handle (dve pikčasti liniji) na desni, tap-tarča 44×44.
- Kartice ~15 % nižje (`p-2.5` namesto `p-3`, `text-[13px]` ostane).
- Potrdi v sticky action baru.

**Vijuga**
- Debelejša sled izbranih črk (thick stroke lin. gradient med središči celic).
- Shake 200ms ob neveljavni potezi.
- Seznam iskanih besed: prikaz dolžin kot pikčasti podčrtaji (5 pik = 5 črk), ob najdbi barvno + prečrtano in premik na dno kot »najdene«.
- »Počisti« kompakten sekundarni gumb v sticky baru.

**Odmev**
- Avdio kartica nižja (`py-6` → `py-4`).
- Prava valovna oblika: majhen `<canvas>` z `AnalyserNode` iz obstoječega `HTMLAudioElement`, ali statična generirana valovna sled (deterministična po `preview_url`), če analyser ne deluje na iOS Safari.
- Play gumb: ikona ▶ z manjšo krožno površino (56px), primarni slog v barvi igre.
- Poskusi: pika-indikator `● ● ○ ○ ○ ○` z jasnim trenutnim (obarvana), porabljenimi (siva) in prihodnjimi (obroba).
- Vnos naslova/izvajalca s predlogi: v `OdmevGame` uporabim `<datalist>` polnjen iz iTunes search rezultatov (že klicem API v tem componentu; dodam second-tier suggest).
- »Naslednji« → »PRESKOČI POSKUS →«.

**Planinka**
- Debelejša črta izrisane poti; zadnje polje s pulse-ring markerjem.
- Nedovoljena poteza: kratek shake + toast »Ni sosednje polje« oz. »Že obiskano«.
- »Korak nazaj« in »Ponastavi« vedno vidna v sticky baru (secondary), z berljivim disabled stanjem.
- Progress bar v barvi igre (zelena), da je v skladu s pravilom »ena barva na igro«.

## 6. Naslovnica in footer

- Nad odštevalnikom cross-fade med »Nova izdaja čez« / »Današnja uganka na voljo še« (250ms opacity, brez layout shift), ne trd cut. Menjava vsakih 5s ostane.
- Nov `src/components/EditorialFooter.tsx` z linki: `O Top5ob5 · Kako igrati · Pišite nam · Zasebnost · Pogoji`. Ustvarim tudi 5 statičnih route stubov (`/o-nas`, `/kako-igrati`, `/kontakt`, `/zasebnost`, `/pogoji`) s placeholder vsebino, da linki ne vodijo v 404.
- Footer se pojavi na `/` in `/igra/$game` pod glavno vsebino.

## Tehnične podrobnosti

- Safe-area: v `styles.css` dodam util `.pb-safe { padding-bottom: max(1rem, env(safe-area-inset-bottom)); }` in ga uporabim v action baru.
- Sticky bar wrapper: `sticky bottom-0 z-40 bg-background/95 backdrop-blur border-t border-border pt-3 pb-safe`.
- Novih migracij ni. Vse spremembe frontend + kopija.
- Verifikacija: Playwright headless na 375×667, 390×844, 360×800; screenshot vsake igre in naslovnice s sticky barom vidnim, disabled gumbi berljivi.

## Kaj NI v tem planu (za kasneje)

Zavestno izpuščam iz tega sklopa, da ostane obvladljivo:
- PWA / Add to Home Screen
- Offline način in error stanja za zvok/omrežje
- Zaključni »NASLEDNJA IGRA →« ekran po vsaki igri (delno že v ResultModal — full flow rework ločeno)
- Server-side analitika začni/dokončaj
- Preverba, da release ob 5.00 uporablja izključno server čas

Če želiš, katerokoli od teh vključim, ali ločim v naslednji plan.
