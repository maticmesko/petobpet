# Interaktivni explainerji za vseh 5 iger

Zamenjamo obstoječi tekstovni `GameExplainer.tsx` z novim **interaktivnim** sistemom, ki v enem zaslonu pokaže mini primer igre. Uporabnik se igre nauči skozi kratko interakcijo, ne skozi 3 alineje besedila.

## Kaj bomo naredili

### Nove datoteke
- `src/components/explainer/InteractiveGameExplainer.tsx` — skupni ovoj (bottom-sheet na mobilu, centriran modal na desktopu), a11y (focus trap, Esc, `aria-modal`), sticky CTA vrstica z `safe-area-inset-bottom`, `100dvh`, `prefers-reduced-motion`.
- `src/components/explainer/tutorials.ts` — tipizirana konfiguracija `GAME_TUTORIALS` (fiksni demo podatki za vsako igro, kopiji v točnem slovenskem besedilu iz zahteve).
- `src/components/explainer/demos/PovezaveDemo.tsx` — 8 ploščic 4×2, dva veljavna razreda (SADJE / POHIŠTVO), "Preveri" gumb, subtle shake ob napačnem, brez štetja napak.
- `src/components/explainer/demos/CasovnicaDemo.tsx` — 3 kartice, drag preko obstoječega vzorca iz `CasovnicaGame.tsx`, "Preveri" zaklene pravilne.
- `src/components/explainer/demos/VijugaDemo.tsx` — 3×3 mreža `M U L / R E C / T O A`, pointer-drag pot skozi `M→U→C→A`, obstoječa rožnata linija iz `VijugaGame.tsx`.
- `src/components/explainer/demos/PlaninkaDemo.tsx` — 4×4 mreža, kače pot, checkpointi 1@[0,0], 2@[1,0], 3@[3,0], samodejna validacija ko so vsa polja pokrita.
- `src/components/explainer/demos/OdmevDemo.tsx` — sintetična "Mojster Jaka" melodija preko Web Audio API (brez omrežja, brez avtoplaya), mock iskalno polje.
- `src/components/explainer/HintTooltip.tsx` — enkratni tooltip ob prvem kliku na "Namig" v pravi igri.

### Spremembe obstoječih datotek
- `src/components/GameExplainer.tsx` — zamenjava vsebine, da uporablja `InteractiveGameExplainer`. Ohranimo obstoječi API (`{ game, onStart }`), da klicalec v `src/routes/igra.$game.tsx` ostane nespremenjen.
- `src/components/GameShell.tsx` — dodamo diskreten "?" gumb v utility bar, ki znova odpre explainer (mode `"help"`, CTA "Nazaj k igri"). Komunikacija preko custom eventa ali propa, ki ga prenese `igra.$game.tsx`.
- `src/routes/igra.$game.tsx` — timer se ne sme začeti dokler je first-visit explainer odprt: `startedAt` inicializiramo šele po `onStart`. Help mode med igro ne resetira timerja.
- Vsak `*Game.tsx`: prvi klik na "Namig" prikaže `HintTooltip` z razlago namiga za to igro (versioned localStorage).

### localStorage ključi (versioned, per-game)
```
top5ob5.explainer.povezave.v2
top5ob5.explainer.casovnica.v2
top5ob5.explainer.vijuga.v2
top5ob5.explainer.planinka.v2
top5ob5.explainer.odmev.v2
top5ob5.hint-tip.<game>.v1
```
Migracija: če obstaja stari `explainer:<key>`, ga preberemo kot "seen" za v2 in počistimo, da uporabnikov ne motimo znova (opcijsko — lahko pustimo, da se pokaže enkrat).

### Layout (skupen)
- Mobilno: bottom-sheet, notranji scroll, page pod njim ne scrolla.
- Desktop: centriran modal.
- Struktura: obstoječa `GameIcon` (~48px) → eyebrow `KAKO SE IGRA` → serif naslov igre → 1 stavek navodila → interaktivni demo → success/feedback → do 2 kratka stavka razlage → sticky CTA.
- Barve: obstoječi tokeni `--<gameKey>` in `--<gameKey>-soft` kot akcent.
- Ni številčenih korakov, ni carouselov, ni emojijev.

### Human feedback fraze (uporabljene skozi vse demote)
"To je povezava!", "Te štiri še nimajo iste povezave.", "Pravilno — najstarejše je zgoraj.", "Še ne. Pravilne kartice smo zaklenili.", "Lepo zavito!", "Pot osvojena!", "Ujeto v 0,5 sekunde!" — točno kot v zahtevi.

### A11y
- Radix `Dialog` (že v projektu preko shadcn) za focus trap, Esc, `aria-modal`.
- Vsi tap-target ≥ 44px.
- Uspeh vedno + tekst + kljukica (ne samo barva).
- `role="status"` za feedback sporočila.

### Kaj se NE spremeni
- Pravila iger, mehanika, timer logika, streak, statistika.
- Home page, header, navigacija.
- Design tokeni.
- Preklop (Flux) ostane brez novega explainerja (spec zahteva samo 5 iger); obstoječi tekstovni ostane, ali ga tudi migriramo — v implementaciji tudi Preklop dobi zgolj tekstni explainer preko istega ovoja (brez interaktivnega demota).

## Tehnična tveganja
- Pointer events znotraj demota lahko trigirajo scroll na iOS Safariju → uporabimo `touch-action: none` znotraj mreže + `preventDefault` na `pointermove`.
- Drag reordering (Časovnica): če je obstoječa implementacija v `CasovnicaGame.tsx` monolitna, jo izluščimo v majhen `SortableList` hook v `src/lib/` in reuseamo v demotu; sicer napišemo minimalen lokalen pointer-based reorder samo za 3 kartice.
- Web Audio: `AudioContext` ustvarimo šele na klik uporabnika (iOS zahteva user gesture).

## Vprašanja pred implementacijo
Nobenih — spec je zelo natančen. Nadaljujem, če potrdiš.
