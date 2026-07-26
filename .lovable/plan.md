## Diagnoza

Preveril sem bazo:

- Družba **Muce** ima 2 člana.
- V `plays` (anonimni izidi) je za **2026-07-26** veliko rešenih iger, tudi za člane Muc.
- V `group_game_results` za **2026-07-26** ni **niti ene** vrstice (obstajajo samo za 2026-07-25).

Kaj se dogaja: `submitGroupScore` na klientu (`src/routes/igra.$game.tsx`) se izvede samo, če `supabase.auth.getSession()` med igranjem vrne sejo. V praksi (mobilni brskalnik, potekla seja, uporabnik odigra pred prijavo, replay, "že rešeno" povratek) mnogokrat ne izvede, in ker je klic v `.catch(() => {})`, napake ne vidimo. Tedenska lestvica prikazuje pretekle dneve (25.), današnji dan pa je prazen — točno kot tebi kaže.

Ločeno: tab **Ta teden** trenutno kaže samo ime + skupno število točk, brez razčlenitve po igrah.

## Popravki

### 1. Družbe: rezultati "Danes" (nova sinhronizacija + trdnejši zapis)

- Nova server funkcija `syncTodayFromPlays({ playerId, date })` v `src/lib/druzbe.functions.ts` (z `requireSupabaseAuth`):
  - Prebere `plays` za dani `playerId` + `puzzle_date` (končane vrstice: `solved` ali `gave_up`).
  - Izračuna `score` z obstoječo funkcijo `scoreFor` in vstavi v `group_game_results` z `user_id = auth.uid()` (idempotentno; obstoječe duplikate ignorira).
- Klic vgradim v `src/routes/_authenticated/druzbe.$id.tsx` in `src/routes/_authenticated/druzbe.index.tsx` (v `useEffect` ob nalaganju: preberi `getOrCreatePlayer().id` in pokliči funkcijo za današnji `getPuzzleDate()`; nato `invalidateQueries(["group-dash"])`).
- Manjši utrjevalni popravek v `src/routes/igra.$game.tsx`: v `handleSubmit` vedno poskusi `submitGroupScore` (tudi ob replayu, če ni "alreadyDone" tokrat), da se v prihodnje ni več treba zanašati na eno samo priložnost.

Kaj to reši: vsi današnji rešeni izidi za prijavljene uporabnike se pojavijo v Družbi takoj po odprtju družbe, tudi če je bila seja med igranjem manjkajoča.

### 2. "Ta teden" — razčlenitev po igrah kot "Danes"

- V `getGroupDashboard` razširim vračilo:
  - `weeklyToday`-slog struktura `weeklyByMember`: za vsakega člana `{ userId, displayName, total, totalTimeMs, games: Record<gameKey, { score, timeMs, solved, days }> }`, kjer se `score`/`timeMs` seštejeta čez zadnjih 7 dni po igrah (`solved` = OR čez teden).
  - `weeklyGameLeaders`: enako kot `today` razdelek "Po igrah", le seštevek čez teden.
- V `src/routes/_authenticated/druzbe.$id.tsx` zavihek **Ta teden** preoblikujem tako, da ima enako obliko kot "Danes":
  1. Skupna lestvica čez teden (že obstaja — obdržim + dodam totalni čas).
  2. "Po igrah" razdelek, ki za vsako igro pokaže vrstni red uporabnikov glede na tedensko vsoto točk pri tej igri (ali "Nihče še ni odigral.").
- Obdržim opombo "najboljših 5 od 7 dni" samo za skupno lestvico; per-game seštevek je preprosta vsota čez 7 dni.

## Tehnično

- Migracije ni potrebne — RLS in obstoječe INSERT politike so v redu.
- Brez sprememb v igralni logiki.
- Vse spremembe so v `src/lib/druzbe.functions.ts`, `src/routes/_authenticated/druzbe.$id.tsx`, `src/routes/_authenticated/druzbe.index.tsx`, `src/routes/igra.$game.tsx`.