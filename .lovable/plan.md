## 5 sprememb — besedilo, RLS, in nova igra Odmev

### 1) Serifna pisava za "Danes pripravil"
V `src/routes/index.tsx` (label pod mastheadom) zamenjaj Libre Franklin (UI sans) s Source Serif 4 v italiku, manjše velikosti, `text-muted-foreground`, da se ujema z uredniško podobo strani (isti stil kot uvodniki NYT — "By …").
- Razred: `font-serif italic text-sm text-muted-foreground`
- Ime urednika naj bo v isti serifni pisavi, brez pretiranega poudarka.

### 2) Popravek RLS pri ustvarjanju družbe
Simptom: `new row violates row-level security policy for table "groups"` — insert policy `(owner_id = auth.uid())` zavrne vrstico.

Verjeten vzrok: `context.supabase` uporablja publishable apikey + user Bearer, a PostgREST za pravilen `auth.uid()` potrebuje, da je user JWT poslan kot Authorization Bearer in da middleware ne prepiše te glave. Preveril bom, ali auth-attacher na klicni strani (client) sploh doda `Authorization: Bearer <user_jwt>` za `createGroup` (uporabniku, ki je pravkar prijavljen prek Google OAuth-a).

Ukrepi:
- Server-side v `createGroup` dodam log ki potrdi, da `context.userId` obstaja (in odstranim po fixu).
- Če je bearer OK, prehod na `supabaseAdmin` insert (kot pri `joinGroupByCode`) z eksplicitnim `owner_id: context.userId` — to obide RLS in ohrani varnost (userId prihaja iz preverjenega JWT-ja).
- Trigger, ki dodaja owner-ja med `group_members`, mora vseeno delovati; če trigger uporablja `auth.uid()`, ga popravim, da bere `NEW.owner_id`.

### 3) FLUX → Preklop
Preimenovanje samo v UI-jih; `game_key = "flux"` v bazi ostane nespremenjen (izognemo se migraciji tuje kode).
- `src/lib/game-config.ts`: `name: "Preklop"`, `tagline` osvežen.
- Vsa druga UI besedila, ki omenjajo "FLUX", zamenjam s "Preklop".

### 4) Preklop iz "Top5" v sekcijo "Poskusi tudi"
- `src/routes/index.tsx`: seznam današnjih iger prikaže samo 4 igre (povezave, časovnica, vijuga, planinka) + peto (novo Odmev, korak 5).
- Pod glavnim seznamom nova sekcija `Poskusi tudi` z ločenim naslovom in eno kartico (Preklop). Isti `GameCard` komponent, brez odštevalnika/statusa "danes".
- `finalizeDay` (streak/perfect-day) upošteva samo 5 dnevnih iger; Preklop ne šteje.
- Igra ostane dostopna na `/igra/flux` (route se ne preimenuje).

### 5) Nova igra: Odmev (audio-guess prek iTunes Search API)

**Pravila (kot v priloženem prototipu, prilagojeno našemu stilu):**
- 6 poskusov, vsak razkrije daljši odlomek: 0.1s → 0.5s → 2s → 4s → 8s → 15s.
- Uporabnik ne piše prosto — v iskalno polje tipka, po 350 ms debounce se pokliče iTunes Search API, prikaže seznam zadetkov s cover artom; klik izbere odgovor, gumb "Ugani" se aktivira šele po izbiri (preprečimo tipkarske napake).
- Match: primerjava izbrane pesmi (artist+title) s pravo pesmijo dne (case-insensitive, fuzzy izenačenje presledkov/diakritike).
- Skip = poraba enega poskusa.
- Ob rešitvi: cover, naslov, izvajalec, emoji-grid za deljenje, 30s preview.

**UI (v obstoječem uredniškem stilu):**
- Nova komponenta `src/games/OdmevGame.tsx`. Brez temnega Songless dizajna — uporabimo naše tokene, serifni naslov, monospaced timer, minimalno waveform (thin CSS bars z animacijo).
- Rezanje odlomka: `fetch(previewUrl) → AudioContext.decodeAudioData` za sample-accurate rezine; fallback na `<audio>` + `setTimeout(pause)`, če CORS blokira.
- Hint: naslednji korak razkrije naslednjo dolžino odlomka (kot Wordle — 6 korakov je hkrati struktura hintov). Če želimo enotnost s časovno kaznijo, hint = kar "predvajaj naslednji, daljši odlomek" (brez dodatnih 30 s kazni, ker je to del pravil igre).

**Podatkovni model (Supabase):**
- `song_pool` tabela — seed knjižnica pesmi:
  - polja: `artist text`, `title text`, `category text` (opcijsko), `difficulty text` (opcijsko), `played_on date` (nullable, unique-ish za rotacijo), timestamps.
  - RLS: samo admin (service_role) piše; javno branje ni potrebno.
- `daily_song` tabela — kaj se predvaja določen dan:
  - polja: `puzzle_date date PK`, `title`, `artist`, `preview_url`, `artwork_url`, `itunes_track_id bigint`, `category text` (naslov uganke dneva, obvezen — vsaka igra ima naslov).
  - RLS: `anon` in `authenticated` SELECT samo za `puzzle_date <= today` (podpremo release ob 5:00 preko `is_published`).
- Oba dobita `GRANT`e in RLS po pravilih projekta.

**Admin (`/admin`):**
- V koledarju ob kliku na dan poleg obstoječih polj (Povezave/Časovnica/…/urednik/quote) dodam nov razdelek "Odmev — pesem dneva":
  - iskalno polje (iTunes search, debounced), rezultati s cover artom in previewUrl,
  - polje "Kategorija/Naslov uganke" (obvezno),
  - "Shrani" — kliče `adminSetDailySong` server function (uporabi `supabaseAdmin`), ki preveri `previewUrl` in vpiše/posodobi `daily_song`.
- Poleg tega gumb "Auto-plan Odmev" — obide `song_pool`, izbere naključno pesem z `played_on IS NULL`, pokliče iTunes za `previewUrl`, retry do 5×, shrani `daily_song` in označi `played_on`.
- Ločen zavihek "Song pool": upload `.json` (`[{artist,title,category?,difficulty?}]`) → bulk insert v `song_pool`.

**Cron (opcijsko, ni v prvem paketu — ostane admin-driven):**
- Kasneje dodamo `pg_cron` + `pg_net` klic na `/api/public/hooks/pick-daily-song` route, ki naredi enako kot "Auto-plan Odmev".

**Integracija v bundle:**
- `getDailyBundle` v `src/lib/games.functions.ts` doda polje `odmev: { title, artist, previewUrl, artworkUrl, itunesId, category } | null` in označi Odmev kot `ready`, če je zapis za današnji dan v `daily_song`.
- `src/routes/igra.$game.tsx` doda case za `"odmev"` (in gameKey type).
- `src/lib/game-config.ts` doda meta za Odmev (barva `--odmev`, emoji npr. `🔊`).
- `src/styles.css` doda CSS spremenljivko `--odmev`.
- Rezultat: `submitPlay` + `submitGroupScore` (score = enak vzorec: max(400, 1000 − 50·hints − seconds), kjer je "hints" število porabljenih odlomkov − 1).

**Deljenje:** emoji-grid v `ResultModal.tsx` za Odmev — 6 kvadratkov s stanjem: 🟩 uganjeno, 🟥 zgrešeno, ⬜ neuporabljen.

### Vpliv na obstoječe
- Preklop ostane rešljiv, a ne šteje več v dnevni "perfect day". Streak ni več v UI (že prej odstranjen), zato ni regresije.
- OG-slike in `head()` za `/igra/flux` in `/igra/odmev` dobita nove `title`/`description`.
- Vsi nizi so v slovenščini, brez omembe "kazni".

### Vrstni red implementacije
1. Migracija: `song_pool`, `daily_song` + GRANTs + RLS.
2. Rename FLUX → Preklop v `game-config` + kartica v "Poskusi tudi".
3. RLS fix za `createGroup` (admin insert + trigger pregled).
4. Serif fix za "Danes pripravil".
5. Odmev: OdmevGame komponenta, admin UI (iTunes search + auto-plan + song pool importer), server fn `adminSetDailySong`, `adminAutoPlanSong`, `adminImportSongPool`, extension `getDailyBundle`, wiring v `igra.$game.tsx`, ResultModal emoji-grid.

Vse spremembe spoštujejo obstoječi uredniški dizajn (Source Serif 4 headline + Libre Franklin UI + monokromatske ploskve, brez gradientov).