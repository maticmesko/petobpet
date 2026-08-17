# Enoten zaključni zaslon za vse igre

## Kje smo danes

Pet dnevnih iger že uporablja isti `ResultModal` in isto animacijo kljukice (`SolveBurst`), a vsaka igra sama ročno sestavi ta zaključek — zato so nastale razlike:

- Ob uspehu vse igre počakajo kljukico, ob predaji/porazu pa se modal pri Povezavah, Časovnici, Vijugi, Planinki in Preklopu odpre takoj, pri Odmevu pa z zamikom 400 ms.
- Vsaka igra ponavlja isto stanje (`result`, `burst`) in isto zaporedje klicev — enostavno se razide, kadar se ena igra spremeni.
- Križanke (Mini, Midi, Vikend skandinavka) imajo **popolnoma svoj** zaključni zaslon, napisan v `krizanka.$variant.tsx`: brez animacije kljukice, brez točk, brez deljenja, brez ankete, brez "Igraj znova", z ročno sestavljenim seznamom dejstev.

## Kaj naredimo

1. **Ena skupna komponenta zaključka** za vseh osem iger (5 dnevnih + 3 križanke):
   - animacija kljukice (`SolveBurst`) v barvi igre,
   - takoj za njo enoten modal: ikona igre, naslov (Rešeno / Rešitev razkrita), ime igre in številka uganke, točke, percentil, niz, peterček napredka, seznam zanimivosti, anketa, gumbi (Nadaljuj / Igraj znova / Deli / Prijavi napako / Zapri),
   - enak čas in enako zaporedje animacij v vseh igrah, tudi ob predaji in porazu (takrat brez kljukice, z enotnim kratkim zamikom).
2. **Križanke dobijo isti zaključek** kot dnevne igre: kljukica, točke, deljenje, anketa, "Igraj znova". Deli, ki so smiselni le za dnevni peterček (peterček napredka, "Nadaljuj: naslednja igra"), se pri križankah skrijejo, gumb pa je "Nazaj domov →".
3. Vse igre nato uporabljajo isti klic — nobena ne sme več sama sestavljati modala.

Videz dnevnih iger ostane tak, kot je zdaj (to je referenca); križanke se poravnajo nanj.

## Tehnične podrobnosti

- Nova komponenta `src/components/completion/GameCompletion.tsx`:
  - props: `meta` (ključ, ime, barva, ikona), `result: ResultInfo | null`, `burst: boolean`, `onClose`.
  - Interno renderira `SolveBurst` + `ResultModal`; en sam vir časovnice.
- Nov hook `src/components/completion/useCompletion.ts` (oz. `src/lib/use-completion.ts`):
  - `const completion = useCompletion()` vrne `{ finish(result, opts), node }`, kjer `finish` sam odloči o kljukici (`result.solved`) in enotnem zamiku (`SOLVE_BURST_MS` oz. 400 ms), tako da igre ne držijo več lastnega `burst`/`setTimeout`.
- `ResultModal` se generalizira:
  - namesto `game: GameMeta` sprejme `meta: CompletionMeta` = `{ key: string; name: string; color: string; icon: ReactNode; daily: boolean }`; `GameIcon` oz. `CrosswordIcon` se poda kot `icon`, da ni pogojev v modalu.
  - Sekcije, vezane na peterček (`BrandBars variant="progress"`, `nextDailyGame`, 5/5 preusmeritev, `buildShareText` z dnevnimi rezultati), se izvedejo le pri `daily: true`. Pri križankah je deljenje enovrstično besedilo (ime križanke, čas, namigi).
  - `useGameFlow()` in `useCurrentPuzzleNumber()` ostaneta, a delujeta s privzetimi vrednostmi; `krizanka.$variant.tsx` ovijemo v `GameFlowProvider` (`date`, prazni `plays`, `replay` = ponovni zagon križanke) in `PuzzleNumberProvider`, da anketa in "Igraj znova" delujeta enako.
- Prilagoditve po datotekah:
  - `src/games/PovezaveGame.tsx`, `CasovnicaGame.tsx`, `VijugaGame.tsx`, `PlaninkaGame.tsx`, `FluxGame.tsx`, `OdmevGame.tsx`: odstranimo lokalna `burst`/`setTimeout`/`SolveBurst`/`ResultModal` in uporabimo `completion.finish(...)` + `completion.node`. Vsebinske posebnosti (`extraFacts`, `metric`, `hideHintFacts`, `hideTimeFacts`, vrh pri Planinki, pesem pri Odmevu) ostanejo — podamo jih kot del `ResultInfo`.
  - `src/routes/krizanka.$variant.tsx`: izbrišemo ročni zaključni blok in namesto njega sestavimo `ResultInfo` iz `useCrossword` stanja (`solved: true`, `totalMs = elapsedMs + hintsUsed*30s`, `hintsUsed`, `mistakes: 0`, `metric` = čas reševanja) ter ga podamo skupni komponenti. `CrosswordOverlay` obdrži samo še vlogo okvirja za sporočilo "napačna polja".
  - `src/components/crossword/CrosswordShell.tsx`: brez sprememb videza igralne površine.
- `ResultInfo` ostane isti tip (razširjen ni potreben), zato `src/routes/igra.$game.tsx` in `admin.preview.$game.tsx` ne potrebujeta sprememb v logiki.
- Preverimo tudi admin predogled (`/admin/preview/$game`), da še vedno prikaže zaključek.

Brez sprememb v točkovanju, shranjevanju rezultatov in analitiki (dogodki ostanejo tam, kjer so danes).
