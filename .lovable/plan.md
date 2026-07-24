## Tri manjši popravki besedila

**1. Odstrani vsak "kazni/kazen" iz UI**
V `src/components/ResultModal.tsx` (vrstica 230) nadomesti trenutni podnaslov časa:
- Prej: `"Vključno s kaznimi za N namigov" / "Brez kazni."`
- Novo: če je uporabnik uporabil namige → `"Z N namigi"`, sicer → `"Brez namigov."` (nevtralno, spodbudno, brez omembe kazni)

Drugje v kodi ni najdenih "kazn" nizov (samo interne spremenljivke `penaltyMs`, ki jih uporabnik ne vidi — te pustimo).

**2. Popravi besedilo za Nočno sovo**
V `src/components/ResultModal.tsx` (vrstica 219, `timeOfDayFact`):
- Prej: `Nočna sova — "Rešeno pred jutranjo kavo."`
- Novo: `Nočna sova — "Miselni trening v tišini noči."` (deluje ob 2h zjutraj enako kot ob 5h)

**3. "Sestavil(a)" → "Danes pripravil:"**
- `src/routes/index.tsx` vrstica 80: label pod mastheadom spremeni iz `Sestavil<a>: <ime>` v `Danes pripravil: <ime>`.
- `src/routes/admin.index.tsx` vrstica 352: v admin editorju label polja spremeni iz `"Sestavil (urednik dneva)"` v `"Danes pripravil (urednik dneva)"` za konsistentnost.

Vse spremembe so čisto besedilne, brez logike ali baze.