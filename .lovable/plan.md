Uredimo admin panel tako, da bo dnevno urejanje edicij hitrejše in bolj vizualno. Trenutno je dodeljevanje eventov datumu skrito v spustnih menijih, ustvarjanje eventov gre samo prek JSON, in ni načina da event vidiš rešljivega pred dodelitvijo. Vse tri stvari popravimo — brez sprememb same igre in brez sprememb baze.

## 1. Koledarski pregled (nov zavihek "Koledar")

Zamenja levi seznam "60 dni" z bogatim koledarjem:

- 30-dnevna mreža (5×6), z možnostjo naprej/nazaj
- Vsaka celica pokaže datum + 4 pikice statusa: 🟢 Povezave / 🟢 Časovnica / 🟢 Vijuga / 💬 Misel (siva pika = manjka, barvna = dodeljeno)
- Klik na dan odpre desni panel z dodelitvijo eventov za ta dan (obstoječi `SinglePicker`-ji)
- Iz desnega panela je za vsako igro klik "▶ Preizkusi" ki odpre `/admin/preview/$game?date=...`
- Gumb "Kopiraj razpored → naslednji teden" (bulk: če je danes poln, ponovi izbor +7 dni)

```text
┌─ Julij 2026 ──────────────────── < today > ─┐
│  Pon   Tor   Sre   Čet   Pet   Sob   Ned    │
│  20    21    22    23◄   24    25    26     │
│  🟢🟢🟢💬  🟢🟢⚪⚪  🟢⚪⚪⚪ ...           │
```

## 2. Vizualni obrazci za evente (nadomesti surov JSON)

V zavihku "Eventi" trenuten textarea z JSON zamenjamo z obrazci prilagojenimi igri (JSON textarea ostane skrit pod "napredno"):

- **Povezave**: 4 skupine × 4 vhodna polja + izbirnik nivoja (rumena/zelena/modra/vijolična) + polje "ime skupine"
- **Časovnica**: dinamičen seznam vrstic (dogodek, letnica, oznaka, dejstvo) + gumb "+ dogodek" in "🗑" ob vsaki vrstici; polje "tema" + emoji
- **Vijuga**: gridovna komponenta N×M za mrežo črk (single-char inputi), pod njim seznam besed z gumbom "🖱 nariši pot" ki v `<svg>` overlay-u sledi kliku po celicah in shrani `path`

Vsak obrazec ima:
- Sprotno validacijo (rdeč obris + kratek opis manjka: "Skupina 'Reke' — vpiši še 2 besedi", "Letnica manjka pri 3. dogodku")
- Gumb "Shrani" onemogočen dokler ni validno
- Gumb "▶ Preizkusi kot današnji" (začasno dodeli današnjemu dnevu ali navigira na standalone predogled)

## 3. Predogled brez dodelitve (rešitev "ni predogleda pred objavo")

Trenutni `/admin/preview/$game?date=...` prebere iz baze. Razširimo tako, da lahko sprejme tudi event `id` v query stringu (`?eventId=...`) in ga v predogledu uporabi neposredno — ne glede na to, ali je dodeljen kateremu dnevu. Iz obrazca event editorja gre gumb "▶ Preizkusi" naravnost sem, brez shranjevanja/dodeljevanja.

## Tehnične podrobnosti

- **Nove komponente**:
  - `src/components/admin/CalendarGrid.tsx` — mesečna mreža s statusnimi pikicami
  - `src/components/admin/PovezaveEditor.tsx` — 4×4 obrazec
  - `src/components/admin/CasovnicaEditor.tsx` — dinamičen seznam dogodkov
  - `src/components/admin/VijugaEditor.tsx` — grid + pot risanje na svg overlay
- **Server functions** (`src/lib/admin.functions.ts`):
  - Razširimo `adminListCalendar` da vrne tudi seznam datumov v poljubnem obdobju (from/to namesto from/days), da lahko koledar naprej/nazaj lista brez novih endpointov
  - Dodamo `adminGetEvent({ table, id })` za predogled po id-ju
- **Route razširitev**:
  - `src/routes/admin.preview.$game.tsx`: podpre `search.eventId` — če je podan, prebere event neposredno prek `adminGetEvent`
- **`src/routes/admin.tsx`**:
  - "Urnik" zavihek preimenujemo v "Koledar" in mu vgrajenimo novo `CalendarGrid` levo namesto seznama
  - "Eventi" zavihek: `EventTable` še naprej lista evente, urejanje pa gre v modal z novimi vizualnimi obrazci (JSON textarea skrit pod "napredno")
- **Ničesar ne spreminjamo v**: shemi baze, RLS, igralnih komponentah, generatorjih, `getDailyBundle`, auth.

## Vrstni red implementacije

1. `CalendarGrid` + razširitev `adminListCalendar` na from/to → prikaz v "Koledar" zavihku
2. `adminGetEvent` + `admin.preview.$game.tsx` sprejme `eventId` search param
3. Vizualni editorji za vse tri igre (Povezave → Časovnica → Vijuga), z gumbom "▶ Preizkusi" ki uporabi eventId route
4. "Kopiraj razpored +7 dni" bulk akcija (mala QoL izboljšava)
