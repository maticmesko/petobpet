# Dnevne uredniške misli

## Cilj
Pred vsako uganko (samo prvič v dnevu) prikaži današnjo misel: `occasion` (majhno) + `note` (veliko), fade-in, dokler uporabnik ne tapne. V adminu podpri uvoz `.json` za 365 dni in urejanje posameznih dni.

## Podatkovni model
Nova tabela `editorial_notes` (letno ponovljivo, ključ MM-DD):
- `md` text primary key (format `MM-DD`)
- `tag` text
- `occasion` text
- `note` text
- `theme` text
- `updated_at` timestamptz

RLS: `SELECT` za `anon` + `authenticated` (javna vsebina). Pisanje samo prek admin server fn (service role). GRANT-i po pravilih.

Obstoječih `praise_lines` in `daily_puzzles.quote_id` se ne dotikamo (ostane za praise po zmagi).

## Server funkcije (`src/lib/games.functions.ts`)
- `getEditorialNote({ date })` → prebere row po `MM-DD` (public server client, anon SELECT). Vrne `{ occasion, note, tag, theme } | null`.

## Admin (`src/lib/admin.functions.ts` + UI)
- `adminImportEditorialNotes({ items })` — sprejme cel array iz uploadanega JSON-a, upsert po `md` (`date` polje "MM-DD").
- `adminListEditorialNotes()` / `adminUpdateEditorialNote({ md, ... })` za urejanje.
- Nov zavihek v `/admin`: "Misli" — uvoz `.json` (drag&drop), seznam vseh 365 vnosov, inline uredi `occasion` / `note` / `tag` / `theme`.

## Prikaz pred uganko
Nova komponenta `src/components/DailyNoteGate.tsx`:
- Fetch današnje misli prek `useQuery(['editorial-note', date])`.
- Fade-in overlay: majhen `tag`/`occasion` zgoraj (eyebrow), spodaj velik serif `note`. Diskretno "Tapni za začetek" na dnu.
- Klik kjerkoli → zapre gate.
- Prikaz samo prvič na dan za to uganko: localStorage ključ `top5:note-seen:${date}:${gameKey}` (nastavi ob zaprtju).
- Če ni misli za ta dan → gate skip.

Integracija v `src/routes/igra.$game.tsx`: pred `inner` render `<DailyNoteGate date={date} gameKey={gameKey}>{inner}</DailyNoteGate>`. `GameExplainer` (obstoječi first-visit) se prikaže po zaprtju misli.

Če je uganka že rešena (`alreadyDone` in ne `replaying`), gate preskočimo — banner in uganka se prikažeta normalno.

## Migracija
```sql
CREATE TABLE public.editorial_notes (
  md text PRIMARY KEY CHECK (md ~ '^\d{2}-\d{2}$'),
  tag text,
  occasion text,
  note text NOT NULL,
  theme text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.editorial_notes TO anon, authenticated;
GRANT ALL ON public.editorial_notes TO service_role;
ALTER TABLE public.editorial_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read notes" ON public.editorial_notes FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.editorial_notes
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();
```

## Dela po korakih
1. Migracija + tabela.
2. Server fn `getEditorialNote` + admin fn (`import`, `list`, `update`).
3. Admin UI zavihek "Misli" (uvoz + tabela + inline urejanje).
4. Komponenta `DailyNoteGate` + integracija v `igra.$game.tsx`.
5. Uvozim vaš `top5ob5_uredniske_note_365.json` v isti migraciji kot seed (365 vrstic).
