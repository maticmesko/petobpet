# Družbe + 7 popravkov

## 1. Družbe (zasebne skupine)

### Auth
- Vklopim **samo Google** (managed OAuth) prek `supabase--configure_social_auth` + `email`/geslo onemogočim; Apple/OTP kasneje.
- Nova javna pot `/prijava` z gumbom "Nadaljuj z Googlom". `redirect_uri = window.location.origin/prijava?next=<orig>` — po hidraciji session → navigate na `next`. Solo igranje ostane brez prijave.
- Root doda enkraten `onAuthStateChange` (invalidate router + query cache samo na SIGNED_IN/OUT/USER_UPDATED).

### DB (nova migracija)
- `profiles` (id → auth.users, display_name, avatar_url) + trigger auto-create ob signup.
- `groups` (name, emoji, owner_id, invite_code unique 6-znakov, created_at).
- `group_members` (group_id, user_id, role owner|member, unique(group_id,user_id)).
- `group_game_results` — **ločeno od obstoječih `plays`** da ne posegam v anonymous flow (user_id, puzzle_date, game_key, score, mistakes, hints_used, duration_ms, completed_at, unique(user_id,date,game)).
- `has_role`-stil security-definer `is_group_member(_gid,_uid)` za RLS brez rekurzije.
- RLS: profil vidi lastnik + soigralci (prek `is_group_member`); groups/members/results vidijo samo člani; INSERT results samo za auth.uid()=user_id; owner lahko UPDATE groups + DELETE members.
- Server fn `joinGroupByCode(code)` (SECURITY DEFINER RPC) — validira kodo in doda člana; direktni INSERT v `group_members` blokiran.

### Točkovanje (baza + bonus za hitrost)
- Formula po igri: `score = max(400, 1000 − 50·hints − 1·seconds)`; če `gave_up` ali nerešeno → 0. Dnevni skupni = vsota 5 iger.
- Piše se ob `submitPlay` **le če je uporabnik prijavljen** (idempotent upsert; prvi poskus zaklene).

### UI
- Domača stran: pas "Tekmuj s svojimi" → gumbi **Ustvari družbo** / **Pridruži se s kodo** (ali odpri /prijava).
- `/druzba/$code` — javno povabilo, po prijavi klic `joinGroupByCode`.
- `/druzbe` seznam + `/druzba/$id` z zavihki **Danes / Ta teden / Člani**:
  - Pred oddajo lastnega rezultata: samo "6 od 9 članov je danes že igralo" (brez točk).
  - Po oddaji: dnevna lestvica, tedenska (best 5 od 7), zmagovalec po igri, statistika.
  - Deli: native share + copy link + QR (`qrcode` paket).
- `ResultModal`: po zmagi doda blok "V družbi X si trenutno N. od M" (za vsako uporabnikovo družbo) + gumb Izzovi prijatelja (share link).

### Postopek gradnje
1. Migracija (tabele, RLS, GRANT, RPC, trigger).
2. `supabase--configure_social_auth` (Google, disable email).
3. `/prijava` + root auth listener + `_authenticated` gate (integracijski).
4. Server fn: `createGroup`, `joinGroupByCode`, `listMyGroups`, `getGroupDashboard`, `regenerateInviteCode`, `removeMember`, `getGroupResultsForDate`.
5. UI komponente (dashboard, invite, QR).
6. Integracija scoringa v `submitPlay` (samo če `context.userId`).

## 2. Odstranim "Pozitivne misli" iz admina
V `src/routes/admin.index.tsx` in `src/lib/admin.functions.ts` odstranim ves stari koncept praise/pozitivne misli (Uredniške note ostanejo). Tabelo `praise_lines` pustim pri miru (samo UI/fn odstranim).

## 3. Uredniška nota — enkrat dnevno
`DailyNoteGate` localStorage ključ spremenim iz `top5-note-seen:${date}:${gameKey}` v `top5-note-seen:${date}` (brez per-game segmenta). Prikaz ostane fade-in pred igro.

## 4. Izbrišem "Tvoja statistika"
- Odstranim `src/routes/statistika.tsx` + link na home + link v `GameShell` če obstaja.

## 5. Planinka — vidna zelena črta
V `src/games/PlaninkaGame.tsx` polje s črto renderiram **nad** kvadratki (višji z-index) ali sledenj SVG overlay preko celotne mreže (currentColor = --planinka), tako da poteka jasno preko kvadratkov, ne pod njimi. Kvadratki dobijo pol-transparentno ozadje kjer prečka pot.

## 6. Naslov uganke tudi pri Povezavah
V `PovezaveGame` dodam ekvivalent naslova (iz `connection_groups.title` če obstaja, sicer iz `povezave_events.title`) — enako mesto kot Časovnica/Vijuga/Planinka.

## 7. Več fanfaktov
V `ResultModal` razširim generator:
- Čas dneva ob rešitvi: **jutranja ptica** (<08:00), **večerna ptica** (19:00–23:00), **nočna ptica** (23:00–05:00).
- **Najtrša uganka dneva** (če je ta igra imela najnižji % rešitve v skupnosti danes — iz `getDayStats`).
- Osebni: "brez namigov", "brez napak", "manj kot 60 s", "hitreje od 80 % igralcev".
- Streak-podobne mini značke (npr. "3 dni zapored to igro"). Uporabim več variant → naključna izbira 1–2 spodbudnih.

## 8. Masthead + urednik dneva
- Iz `src/routes/index.tsx` odstranim podnaslov "Pet miselnih ugank · ". Ostane samo "Uganka №X".
- V `daily_puzzles` dodam kolono `editor_name text` (migracija, nullable).
- V `getDailyBundle` vrnem `editorName`.
- Pod masthead render "Sestavil: <ime>" če obstaja.
- Admin: v CalendarGrid/dnevnem urejevalniku input polje "Urednik dneva" (server fn `adminSetEditor(date, name)`).

## Tehnične opombe
- Ne dotikam se `plays` / obstoječega anonimnega poteka — družbe uporabljajo ločeno tabelo `group_game_results` pisano vzporedno ob `submitPlay`.
- Vsi novi server fn-ji z `requireSupabaseAuth` middleware; javni `/druzba/$code` view kliče anonymous fn `previewInvite(code)` (samo ime + št. članov).
- `src/start.ts`: preverim da je `attachSupabaseAuth` v `functionMiddleware` (če ni ga dodam).

## Vrstni red implementacije
Manjše najprej (hitri wins), potem Družbe:
1. Nalogi 2, 3, 4, 5, 6, 8 (frontend/vsebina + 1 mikro migracija za `editor_name`).
2. Naloga 7 (fanfakti).
3. Družbe: migracija → auth → server fn-ji → UI.