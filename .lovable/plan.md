## Enforce: en event = največ en dan v koledarju

Trenutno stanje (preverjeno v `src/lib/admin.functions.ts`):
- `adminAutoAssignEvent` in `adminAutoPlanAll` že preverjata `usedIds`, tako da se pri avtomatskem načrtovanju en event ne uporabi dvakrat.
- `adminSetDailyEvent` (ročno) NE preverja, ali je isti `eventId` že dodeljen na drugem dnevu — to je odprta luknja.
- `adminCopyRange` prekopira cel `daily_puzzles` zapis (skupaj z vsemi `*_event_id`) na več datumov — trenutno lahko podvoji vse igre naenkrat.
- Nikjer ni DB-nivojske zaščite (ni unique indeksa), zato ni "hard guarantee".

Cilj: **noben event (povezave/časovnica/vijuga/planinka/odmev) se ne sme pojaviti na več kot enem datumu**, ne glede na pot vnosa. Če se že zgodi, sistem javi napako in samodejno pospravi stanje.

### 1. DB migracija — trda garancija na nivoju baze

Za vsako od 4 event-kolon v `daily_puzzles` ustvari **unique partial index** (dovoli `NULL`, forsira uniqueness ko je vrednost prisotna):

```
CREATE UNIQUE INDEX daily_puzzles_povezave_uniq  ON public.daily_puzzles (povezave_event_id)  WHERE povezave_event_id  IS NOT NULL;
CREATE UNIQUE INDEX daily_puzzles_casovnica_uniq ON public.daily_puzzles (casovnica_event_id) WHERE casovnica_event_id IS NOT NULL;
CREATE UNIQUE INDEX daily_puzzles_vijuga_uniq    ON public.daily_puzzles (vijuga_event_id)    WHERE vijuga_event_id    IS NOT NULL;
CREATE UNIQUE INDEX daily_puzzles_planinka_uniq  ON public.daily_puzzles (planinka_event_id)  WHERE planinka_event_id  IS NOT NULL;
```

Pred index-i najprej pretečeni **detektor + auto-cleanup**: za vsak event, ki nastopa na več `puzzle_date`, obdrži najzgodnejši datum (ali današnji/prihodnji, če obstaja tak z manjšim številom drugih dodeljenih iger) in v drugih vrsticah postavi tisto kolono na `NULL`. Rezultat migracije javi koliko duplikatov je počistil in za katere event ID-je.

Odmev (`daily_song` po `itunes_track_id`): dodaj enak unique partial index na `itunes_track_id`, in počisti duplikate (obdrži najzgodnejši datum).

### 2. Server-fn preveritve (mehka plast + jasen error)

V `src/lib/admin.functions.ts`:

- **`adminSetDailyEvent`**: pred `update`/`insert` naredi `SELECT puzzle_date FROM daily_puzzles WHERE <col> = eventId`. Če najde drug datum:
  - Če je datum enak ciljnemu → no-op (že tam).
  - Sicer: v isti transakciji/postopku prej **`UPDATE daily_puzzles SET <col> = NULL WHERE puzzle_date = <staryDatum>`** (auto-premakni), nato dodeli na nov datum. V odgovoru vrni `{ moved: true, from: staryDatum }`, admin UI naj to pokaže kot info toast ("Uganka premaknjena z 12. 3. → 20. 3.").
- **`adminAutoAssignEvent`**: enako — pred insertom preveri, ali eventId že obstaja drugje; če da, ne dodeli in vrni error `EVENT_ALREADY_SCHEDULED` z datumom.
- **`adminAutoPlanAll`**: `usedIds` set naj se inicializira iz **cele** `puzzle_archive_entries` (status `scheduled`/`published`) + trenutnih `daily_puzzles` vrednosti, ne le iz vrnjenega niza `daily`.
- **`adminCopyRange`**: NE sme kopirati event ID-jev, ker so unikatni. Spremeni tako, da kopira samo `quote_id`/`editor_name` (ali doda opozorilo in preskoči event kolone). Če user vseeno zahteva event kopiranje, vrni `ERROR: puzzle events cannot be reused across dates`.
- **`adminSetDailySong`**: enak self-check nad `daily_song` po `itunes_track_id`.

Vsi ti server fn vrnejo strukturiran error `{ code: "DUPLICATE_EVENT", eventId, existingDate }` ki ga admin UI prikaže kot rdeč toast: *"Napaka: uganka je že dodeljena datumu 15. 3. 2026."*

### 3. Runtime integrity check + admin alert

Nova server fn `adminAuditSchedule()`:
- Preveri za vsak game type, ali obstaja event ID, ki se pojavi >1×.
- Vrne seznam kršitev.
- Pokliče se avtomatsko ob nalaganju `/admin` in `/admin/arhiv`.
- Če najde karkoli, admin UI pokaže rdeč banner na vrhu z gumbom "Popravi (obdrži najzgodnejši datum)".

DB unique index dela migracijo bulletproof za naprej; ta audit je še ena varovalka + vidnost za starejše podatke.

### 4. Frontend: admin UI

- V `CalendarGrid.tsx` / editorju datuma: pri ročni izbiri eventa iz seznama (če obstaja tak dropdown) prikaži poleg imena "· že: DD. MM." kadar je event že razporejen — user takoj vidi.
- Toast/error handling: prikaži `moved` info in `DUPLICATE_EVENT` error smiselno.

### 5. Validacija (po deploy-u)

1. Migracija javi število počiščenih duplikatov (mora biti majhno ali 0).
2. Poskus ročne dvojne dodelitve → event se premakne, star datum ostane brez tiste igre; UI pokaže obvestilo.
3. Ponovni klic auto-plan-all → nič novega ne dodeli za že razporejene event ID-je.
4. Manual INSERT v `daily_puzzles` z že uporabljenim event ID → DB zavrne (unique index).
5. `adminAuditSchedule` na čistem stanju vrne `[]`.

### Tehnične spremembe

- **Nova migracija**: cleanup duplikatov + 4 unique partial indexi na `daily_puzzles` + 1 na `daily_song.itunes_track_id`.
- **`src/lib/admin.functions.ts`**: dopolnjen `adminSetDailyEvent`, `adminAutoAssignEvent`, `adminAutoPlanAll`, `adminSetDailySong`, `adminCopyRange`; nova `adminAuditSchedule`.
- **`src/routes/admin.index.tsx` / `admin.arhiv.tsx`**: kliče `adminAuditSchedule` in kaže banner + toast handling.
- **`src/components/admin/CalendarGrid.tsx`** (če ima event dropdown UI element — sicer preskočimo): namig "že razporejeno na …".

Brez sprememb v gameplayu, RLS, arhivskih tabelah ali javnem branju.
