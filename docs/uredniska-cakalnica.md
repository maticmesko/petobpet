# Uredniška čakalnica (tedenski uvoz) — pogodba

Polročni tok: avtomatizacija (ChatGPT) pripravi predloge, urednik jih v adminu (**Tedenski uvoz**) presluša in potrdi.
Čakalnica nikoli ne spremeni objavljenega dne in nikoli ne zamenja, premakne ali izbriše obstoječega razporeda.

## Tabela `public.top5_editorial_queue`

| stolpec | tip | kdo piše |
| --- | --- | --- |
| `puzzle_date` | `date` PK | uvoz (dan izdaje, koledar Europe/Ljubljana) |
| `payload` | `jsonb` | **samo uvoz** |
| `review_state` | `jsonb` | **samo urednik** prek admina |
| `created_at`, `updated_at` | `timestamptz` | baza |

RLS je vklopljen brez politik; `anon` in `authenticated` nimata dostopa. Bere in piše samo strežnik (service role)
za admin funkcijami (`requireAdmin`). Nobena javna pot ne vrača `payload` (v njem so rešitve).

### Neposreden vpis (SQL)

```sql
INSERT INTO public.top5_editorial_queue (puzzle_date, payload)
VALUES ('2027-01-04', '{ ... }'::jsonb)
ON CONFLICT (puzzle_date) DO UPDATE SET payload = EXCLUDED.payload;
```

- Stolpca `review_state` uvoz **ne navaja**. Če ga vseeno pošlje praznega (`{}`), sprožilec ohrani obstoječe odločitve.
- Uvoz je idempotenten: isti `payload` ne spremeni ničesar, drugačen zamenja samo predloge.
- Enakovredna pot je admin → Tedenski uvoz → »Uvoz tedna (JSON)« s predogledom brez zapisa. Sprejme
  `[{"puzzle_date":"YYYY-MM-DD","payload":{…}}]`, `{"days":[…]}` ali `{"YYYY-MM-DD":{…}}`. Ob kateri koli napaki
  se ne zapiše nič; današnji in pretekli dnevi se preskočijo.

## `payload`

```jsonc
{
  "odmev": [                      // največ 5 predlogov, vrstni red = prednost
    {
      "artist": "…", "title": "…",          // obvezno
      "hint": "…",                           // predlog namiga, največ 5 besed, brez naslova/izvajalca
      "connection": "…", "recognition": "…", // zakaj ta dan, kako prepoznavna je
      "difficulty": 3,                       // število ali besedilo
      "source": "…", "preferred": true,      // neobvezno
      "itunesId": 123, "previewUrl": "https://…", "artworkUrl": "https://…", "clipStartMs": 0 // neobvezno, samo namig
    }
  ],
  "quote": { "text": "…", "author": "…", "source": "…", "translation": "…", "why": "…" },
  "talkabout": { "main": "…", "reserves": ["…"] },
  "notes": "…",
  "manual_tasks": [{ "game": "planinka", "reason": "…" }],
  "difficulty": 3
}
```

Vsa polja razen `artist`, `title` in `quote.text` so neobvezna. `itunesId`/`previewUrl` iz uvoza se **ne zaupata**:
ob potrditvi strežnik posnetek znova poišče v iTunes (lookup po ID) in preveri, da predogled deluje.

## `review_state`

```jsonc
{
  "games": { "odmev": { "status": "scheduled", "at": "ISO", "ref": "itunesId", "note": "predlog 1" },
             "quote": { "status": "approved", "at": "ISO", "ref": "quote_id" },
             "povezave": { "status": "verified", "at": "ISO" } },
  "tasks": { "<game>|<normaliziran razlog>": { "status": "reviewed", "at": "ISO" } }
}
```

Statusi: `scheduled` (pesem vpisana iz čakalnice), `kept` (obstoječa pesem obdržana), `approved` (misel vpisana),
`verified` (obstoječa dodelitev pregledana), `reviewed` (ročno opravilo), `skipped` (misel preskočena).
`scheduled` in `approved` nastaneta samo po uspešnem vpisu; `verified`/`kept` samo, če dodelitev v razporedu res obstaja.
Odprta opravila se računajo iz **dejanskega razporeda** (`daily_puzzles`, `daily_song`), zato oznaka ne more skriti manjkajoče igre.

## Kaj čakalnica vpiše v razpored

| dejanje | pogoj | vpis |
| --- | --- | --- |
| Odmev (`top5_editorial_schedule_song`) | prihodnji dan brez pesmi; isti `itunes_track_id`, isti normaliziran naslov+izvajalec in arhivski zapis ne obstajajo nikjer | `daily_song` + `assign_puzzle_number('odmev', itunesId, dan, namig)` v eni transakciji |
| Misel (`top5_editorial_approve_quote`) | prihodnji dan brez `quote_id` | `praise_lines.text = "besedilo — Avtor"` (če še ne obstaja) + `daily_puzzles.quote_id`; drugi stolpci ostanejo |

Ob konfliktu funkcija vrne kodo (`date_taken`, `track_used`, `song_used`, `archive_exists`, `archive_date_taken`,
`quote_exists`, `not_future`) in ne spremeni ničesar. Zamenjava obstoječe pesmi ostane v Koledarju.
Arhivski naslov Odmeva je vedno namig, nikoli naslov pesmi. Začetek odlomka je največ pri 20 s (30 s predogled − 10 s najdaljši odlomek).

Povezave, Časovnico in Vijugo avtomatizacija razporeja neposredno v obstoječe tabele; čakalnica zanje kaže dejansko
stanje in povezavo v Koledar. Planinka in ostale igre se urejajo v obstoječih urejevalnikih.

## Misel dneva v javni aplikaciji

`daily_puzzles.quote_id` se igralcem trenutno **ne prikazuje** na nobenem zaslonu; uporablja ga samo Social Studio
(»Misel dneva: „…“«). Obstoječe misli v `praise_lines` so kratke vrstice brez avtorja; čakalnica doda avtorja v isto besedilo.

## Preizkusi

`bunx vitest run` — `src/test/editorial-queue.test.ts` (pravila) in `src/test/editorial-queue.db.test.ts`
(branje/pisanje z izmišljenimi podatki; teče samo proti lokalni bazi osnutka na 127.0.0.1, sicer se preskoči).
