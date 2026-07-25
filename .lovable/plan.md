
## 1. Pregled — vključi Odmev, umakni Flux iz "kompletno pokrito"

- `adminCoverage` (`src/lib/admin.functions.ts`):
  - Doda Odmev kot ločeno igro. Baza = `song_pool`, uporabljeni = pesmi razporejene v `daily_song` od danes naprej.
  - `Game` tip razširi na `"povezave" | "casovnica" | "vijuga" | "planinka" | "odmev"`.
  - `manualGames` za `completeUntil` = `["povezave","casovnica","vijuga","planinka","odmev"]` (planinka trenutno generativna, a admin mora vseeno videti, ali obstaja event; če ni eventa, pade nazaj na fallback, torej štejemo `planinka_event_id` prisotnost; enako za odmev preko `daily_song`).
  - `completeUntil` = zadnji zaporedni dan od danes naprej, kjer je vseh 5 iger izpolnjenih. Če katerakoli manjka za določen dan, se veriga prekine.
- `TabPregled` (`src/routes/admin.index.tsx`):
  - `GAME_LABEL` doda `odmev: "Odmev"`.
  - Iz opisne alineje odstrani "FLUX" — samo pojasnilo: "Planinka je generativna kot fallback; Odmev zahteva izbrano pesem dneva."
  - Kartice pokažejo tudi Odmev (`generative: false`).

## 2. Koledar — 6 pik na dnevni kvadrat + preview za Odmev

- `adminListCalendar` (`src/lib/admin.functions.ts`):
  - Poleg `daily_puzzles` prebere še `daily_song` za isti razpon (`gte from`, limit days) in vrne kombiniran seznam: vsakemu dnevu doda `has_odmev: boolean`.
- `CalendarGrid` (`src/components/admin/CalendarGrid.tsx`):
  - `Row` tip razširi z `has_odmev?: boolean`.
  - Dodaj šesto piko "Odmev" (npr. `bg-purple-400`) med Planinko in Miselo; posodobi `complete` da vključuje `hasOdm`.
  - Dopolni legendo.
- `admin.index.tsx` `TabUrnik` preview vrstica:
  - Zamenja `flux` z `odmev` v seznamu `(["povezave","casovnica","vijuga","flux","planinka"] ...)` → `[..., "planinka", "odmev"]`.
- `src/routes/admin.preview.$game.tsx`:
  - V `switch` doda `case "odmev"` — če `!b.odmev` prikaži "Ni izbrane pesmi"; sicer render `<OdmevGame game={game} song={b.odmev} onSubmit={handleSubmit} />`.

## 3. Eventi — pravi Planinka editor

- Migracija: `ALTER TABLE public.planinka_events ADD COLUMN difficulty smallint NOT NULL DEFAULT 3 CHECK (difficulty BETWEEN 1 AND 5);` (checkpoints/solution/size ostanejo, a admin jih ne bo urejal — event samo določa ime vrha in težavnost; generator še naprej riše mrežo iz datuma).
- Nov `src/components/admin/PlaninkaEditor.tsx`: dve polji — `peak` (tekst) in `difficulty` (1–5 gumbi/slider). Shrani nazaj kot `{ id?, peak, difficulty, name: peak, size: 7, checkpoints: [], solution: [] }` (za obstoječi NOT NULL na `size/checkpoints/solution` uporabimo prazne vrednosti — dovolj, generator jih prepiše).
- `EventEditor` v `admin.index.tsx`:
  - Vrne `PlaninkaEditor` za `table === "planinka_events"` PRED `VijugaEditor` fallbackom.
- `emptyEvent("planinka_events")` = `{ peak: "Triglav", difficulty: 3, name: "Triglav", size: 7, checkpoints: [], solution: [] }`.
- `eventSummary("planinka_events")` prikaže `⛰️ {peak} · težavnost {difficulty}/5`.
- `sampleImport("planinka_events")` posodobi na `[{"peak":"Triglav","difficulty":3}]`.
- Generator (`src/lib/generators.ts`) podpiše `generatePlaninka(dateStr, opts?: { peak?: string; difficulty?: 1|2|3|4|5 })`:
  - `difficulty` mapira na `N` in `checkpoints`: 1→(5,4), 2→(6,4), 3→(7,5), 4→(8,6), 5→(9,7).
  - Če `peak` podan, ga uporabi namesto `PEAKS[..]`.
- `games.functions.ts` in `admin.functions.ts` `getDaily` prenaša izbor iz `planinka_events` (peak + difficulty) v `generatePlaninka` in odvrže `checkpoints/solution` iz baze — mreža je vedno deterministično generirana.

## 4. Planinka finale — vrh, nadmorska višina, funfact

- Doda `src/lib/planinka-peaks.ts` s statičnim slovarjem 15+ slovenskih vrhov: `{ [name]: { elevation_m: number; funfact: string } }` (Triglav 2864, Grintovec 2558, Storžič 2132, Škrlatica 2740, Mangart 2679, Stol 2236, Rombon 2208, Krn 2244, Prisojnik 2547, Kanin 2587, Ojstrica 2350, Peca 2126, Raduha 2062, Snežnik 1796, Kamniško sedlo ~1876, ipd. — dejanske vrednosti iz preverjenih virov).
- `PlaninkaGame.tsx` po uspešni rešitvi (`onSubmit` že vrne `ResultInfo`) dopolni pojavno besedilo:
  - V `puzzleTitle` ostane ime vrha.
  - Prenese `elevation` in `funfact` v `ResultInfo` kot dodatna polja (ali skozi `praise`), ki jih `ResultModal` prikaže kot bloka: "⛰️ {peak} · {elevation} m n.v." in kratek funfact pod tem. Če želimo zadržati logiko drugih iger, preprosto sestavimo besedilo (`praise = "Osvojen vrh: Snežnik (1796 m). Funfact: …"`) in ga izpišemo v modalu — brez sprememb `ResultModal` API-ja.
- Logika igre in točkovanje ostane nespremenjena.

## Kaj se ne dotika

- Igralne mehanike (drag, hinti, časovnik), točkovanje in ostale igre.
- Public UI izven Planinka modala.

<presentation-actions><presentation-open-backend>View Backend</presentation-open-backend></presentation-actions>
